"""
node/osmExtract.py - Malha OSM local para o laboratorio, sem Overpass (TASK-BG-088).

Le um extrato do OSM (.osm.pbf ou .osm) com o pyosmium e devolve o que a Overpass devolveria ao
laboratorio para uma area, para a malha sair do mesmo buildGraph do app:

- vias com `highway` na lista navegavel que cruzam a area, com nos, geometria e tags (o `out geom`);
- relacoes `type=restriction` com alguma dessas vias como membro (o `rel(bw.roads)`);
- ids dos nos da area com `highway=traffic_signals` ou `crossing=traffic_signals` (os semaforos).

Dois comandos:

    python osmExtract.py extrair --pbf rio.osm.pbf --bbox sul,oeste,norte,leste --highways "primary|..."
        JSON na saida padrao: { source, elements, trafficSignals }.

    python osmExtract.py recortar --pbf sudeste.osm.pbf --bbox sul,oeste,norte,leste --saida rio.osm.pbf
        Grava so as vias, suas restricoes e os semaforos da area, e a area com a origem em
        `<saida>.area.json`. Le o arquivo grande duas vezes sem indice de posicoes; a extracao por
        romaneio usa o recorte. Via que so atravessa a borda da area, sem no dentro, fica fora.
"""

import argparse
import hashlib
import json
import re
import sys

import osmium

SIGNAL_TAGS = (("highway", "traffic_signals"), ("crossing", "traffic_signals"))


def parse_bbox(text):
    south, west, north, east = (float(v) for v in text.split(","))
    if not (south < north and west < east):
        raise ValueError(f"area invalida: {text} (use sul,oeste,norte,leste)")
    return south, west, north, east


def sha256_of(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def area_path(pbf):
    return f"{pbf}.area.json"


def header_bbox(path):
    """Area do extrato: a do cabecalho ou, no recorte (que nao a grava no cabecalho), a de `<arquivo>.area.json`."""
    reader = osmium.io.Reader(path, osmium.osm.osm_entity_bits.NOTHING)
    try:
        box = reader.header().box()
        if box.valid():
            return [box.bottom_left.lat, box.bottom_left.lon, box.top_right.lat, box.top_right.lon]
    finally:
        reader.close()
    try:
        with open(area_path(path), encoding="utf-8") as handle:
            return json.load(handle)["bbox"]
    except (OSError, KeyError, ValueError):
        return None


def gravar_area(saida, bbox, origem):
    """O BackReferenceWriter nao grava a area no cabecalho: ela vai ao lado do recorte, com a origem."""
    with open(area_path(saida), "w", encoding="utf-8") as handle:
        json.dump({"bbox": list(bbox), "origem": {"file": origem, "sha256": sha256_of(origem)}}, handle)


def inside(bbox, lat, lon):
    south, west, north, east = bbox
    return south <= lat <= north and west <= lon <= east


def segment_crosses(bbox, a, b):
    """Liang-Barsky: o segmento a-b (lat, lon) toca o retangulo, mesmo sem ponta dentro dele."""
    south, west, north, east = bbox
    (y0, x0), (y1, x1) = a, b
    dx, dy = x1 - x0, y1 - y0
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, x0 - west), (dx, east - x0), (-dy, y0 - south), (dy, north - y0)):
        if p == 0:
            if q < 0:
                return False
            continue
        t = q / p
        if p < 0:
            t0 = max(t0, t)
        else:
            t1 = min(t1, t)
        if t0 > t1:
            return False
    return True


def is_signal(tags):
    return any(tags.get(key) == value for key, value in SIGNAL_TAGS)


def extrair(pbf, bbox, highways):
    navigable = re.compile(f"^({highways})$")
    elements = []
    signals = []
    way_ids = set()
    for obj in osmium.FileProcessor(pbf).with_locations():
        if obj.is_node():
            if obj.location.valid() and inside(bbox, obj.location.lat, obj.location.lon) and is_signal(obj.tags):
                signals.append(obj.id)
        elif obj.is_way():
            highway = obj.tags.get("highway")
            if highway is None or not navigable.match(highway):
                continue
            # Trechos de nos com posicao: perto da borda do extrato, no sem posicao corta a via em pedacos.
            pieces, current = [], []
            for ref in obj.nodes:
                if ref.location.valid():
                    current.append((ref.ref, ref.location.lat, ref.location.lon))
                else:
                    if len(current) > 1:
                        pieces.append(current)
                    current = []
            if len(current) > 1:
                pieces.append(current)
            touches = any(
                inside(bbox, lat, lon) or (i > 0 and segment_crosses(bbox, (piece[i - 1][1], piece[i - 1][2]), (lat, lon)))
                for piece in pieces
                for i, (_, lat, lon) in enumerate(piece)
            )
            if not touches:
                continue
            way_ids.add(obj.id)
            tags = {tag.k: tag.v for tag in obj.tags}
            for piece in pieces:
                elements.append(
                    {
                        "type": "way",
                        "id": obj.id,
                        "nodes": [ref for ref, _, _ in piece],
                        "geometry": [{"lat": lat, "lon": lon} for _, lat, lon in piece],
                        "tags": tags,
                    }
                )
        elif obj.is_relation():
            if obj.tags.get("type") != "restriction":
                continue
            members = [{"type": {"n": "node", "w": "way", "r": "relation"}[m.type], "ref": m.ref, "role": m.role} for m in obj.members]
            if any(m["type"] == "way" and m["ref"] in way_ids for m in members):
                elements.append({"type": "relation", "id": obj.id, "tags": {tag.k: tag.v for tag in obj.tags}, "members": members})
    return {
        "source": {"file": pbf, "sha256": sha256_of(pbf), "bbox": header_bbox(pbf)},
        "elements": elements,
        "trafficSignals": signals,
    }


def recortar(pbf, bbox, saida):
    nodes_in_area = osmium.index.IdSet()
    for node in osmium.FileProcessor(pbf, osmium.osm.NODE):
        if node.location.valid() and inside(bbox, node.location.lat, node.location.lon):
            nodes_in_area.set(node.id)
    ways = osmium.index.IdSet()
    counts = {"vias": 0, "restricoes": 0, "semaforos": 0}
    with osmium.BackReferenceWriter(saida, ref_src=pbf, remove_tags=False, overwrite=True) as writer:
        for obj in osmium.FileProcessor(pbf):
            if obj.is_node():
                if obj.id in nodes_in_area and is_signal(obj.tags):
                    writer.add_node(obj)
                    counts["semaforos"] += 1
            elif obj.is_way():
                if "highway" in obj.tags and any(ref.ref in nodes_in_area for ref in obj.nodes):
                    writer.add_way(obj)
                    ways.set(obj.id)
                    counts["vias"] += 1
            elif obj.is_relation():
                if obj.tags.get("type") == "restriction" and any(m.type == "w" and m.ref in ways for m in obj.members):
                    writer.add_relation(obj)
                    counts["restricoes"] += 1
    gravar_area(saida, bbox, pbf)
    return counts


def main(argv):
    parser = argparse.ArgumentParser(description="Malha OSM local do laboratorio (TASK-BG-088)")
    sub = parser.add_subparsers(dest="comando", required=True)
    p_extrair = sub.add_parser("extrair")
    p_extrair.add_argument("--pbf", required=True)
    p_extrair.add_argument("--bbox", required=True)
    p_extrair.add_argument("--highways", required=True)
    p_recortar = sub.add_parser("recortar")
    p_recortar.add_argument("--pbf", required=True)
    p_recortar.add_argument("--bbox", required=True)
    p_recortar.add_argument("--saida", required=True)
    args = parser.parse_args(argv)
    bbox = parse_bbox(args.bbox)
    if args.comando == "extrair":
        json.dump(extrair(args.pbf, bbox, args.highways), sys.stdout)
    else:
        print(json.dumps(recortar(args.pbf, bbox, args.saida)))


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except Exception as error:  # noqa: BLE001 - o chamador recebe a mensagem e o codigo
        print(f"osmExtract: {error}", file=sys.stderr)
        sys.exit(2)
