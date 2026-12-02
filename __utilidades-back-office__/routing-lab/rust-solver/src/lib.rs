pub mod search;
pub mod time_astar;
pub mod walk;

use js_sys::Array;
use search::{search_with, Problem};
use time_astar::{costs_from, time_matrix, TimeCostInput};
use walk::network_meters;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct SearchOutput {
    cost: f64,
    evaluations: u32,
    rounds: u32,
    improvements: u32,
    budget_reached: bool,
    encoded: Vec<u16>,
}

#[wasm_bindgen]
impl SearchOutput {
    #[wasm_bindgen(getter)]
    pub fn cost(&self) -> f64 {
        self.cost
    }

    #[wasm_bindgen(getter)]
    pub fn evaluations(&self) -> u32 {
        self.evaluations
    }

    #[wasm_bindgen(getter)]
    pub fn rounds(&self) -> u32 {
        self.rounds
    }

    #[wasm_bindgen(getter)]
    pub fn improvements(&self) -> u32 {
        self.improvements
    }

    #[wasm_bindgen(getter)]
    pub fn budget_reached(&self) -> bool {
        self.budget_reached
    }

    #[wasm_bindgen(getter)]
    pub fn encoded(&self) -> Vec<u16> {
        self.encoded.clone()
    }
}

/// A mesma busca local da receita. `walk(âncora, endereços ordenados)` devolve os segundos a pé.
#[wasm_bindgen]
pub fn search_anchors(
    n_anchors: u32,
    duration: &[f64],
    has_start: bool,
    has_end: bool,
    stop_overhead: f64,
    max_evaluations: u32,
    perturbation_rounds: u32,
    seed: u32,
    first_anchor: &[u16],
    walk_first_anchor: &[u16],
    validity_offsets: &[u32],
    validity_anchors: &[u16],
    walk_meters: &[f64],
    walking_speed: f64,
    walk: &js_sys::Function,
) -> SearchOutput {
    let problem = Problem {
        n_anchors: n_anchors as usize,
        first_anchor: first_anchor.to_vec(),
        walk_first_anchor: walk_first_anchor.to_vec(),
        validity_offsets: validity_offsets.to_vec(),
        validity_anchors: validity_anchors.to_vec(),
        duration: duration.to_vec(),
        point_count: {
            let extra = usize::from(has_start) + usize::from(has_end);
            n_anchors as usize + extra
        },
        has_start,
        has_end,
        stop_overhead,
        max_evaluations,
        perturbation_rounds,
        seed,
        walk_meters: walk_meters.to_vec(),
        walking_speed,
    };
    let outcome = search_with(&problem, |anchor, members| {
        let list = Array::new();
        for member in members {
            list.push(&JsValue::from(*member));
        }
        let value = walk.call2(&JsValue::NULL, &JsValue::from(anchor), &list).expect("caminhada");
        value.as_f64().expect("a caminhada devolve segundos")
    });
    let mut encoded = Vec::new();
    for stop in &outcome.stops {
        encoded.push(stop.anchor);
        encoded.push(stop.members.len() as u16);
        encoded.extend(&stop.members);
    }
    SearchOutput {
        cost: outcome.cost,
        evaluations: outcome.evaluations,
        rounds: outcome.rounds,
        improvements: outcome.improvements,
        budget_reached: outcome.budget_reached,
        encoded,
    }
}

/// Matriz de duração do A* por tempo. Uma linha por origem, colunas na ordem de `targets`.
#[wasm_bindgen]
pub fn time_durations(
    lat: &[f64],
    lng: &[f64],
    edge_offsets: &[u32],
    edge_to: &[u32],
    edge_meters: &[f64],
    edge_speed: &[f64],
    edge_way: &[f64],
    edge_flags: &[u8],
    junction: &[u8],
    cluster: &[i32],
    centroid_lat: &[f64],
    centroid_lng: &[f64],
    node_rule_offsets: &[u32],
    node_rule_from: &[f64],
    node_rule_to: &[f64],
    node_rule_only: &[u8],
    way_rule_from: &[f64],
    way_rule_via: &[f64],
    way_rule_to: &[f64],
    way_rule_only: &[u8],
    turn_penalty: f64,
    turn_bias: f64,
    oncoming: f64,
    u_turn: f64,
    u_turn_angle: f64,
    straight_max: f64,
    signal_seconds: f64,
    signal_forget: f64,
    protection_angle: f64,
    protection_turn_m: f64,
    protection_closed_m: f64,
    other_speed: f64,
    sources: &[u32],
    targets: &[u32],
) -> Vec<f64> {
    time_matrix(
        lat,
        lng,
        edge_offsets,
        edge_to,
        edge_meters,
        edge_speed,
        edge_way,
        edge_flags,
        junction,
        cluster,
        centroid_lat,
        centroid_lng,
        node_rule_offsets,
        node_rule_from,
        node_rule_to,
        node_rule_only,
        way_rule_from,
        way_rule_via,
        way_rule_to,
        way_rule_only,
        costs_from(TimeCostInput {
            turn_penalty,
            turn_bias,
            oncoming,
            u_turn,
            u_turn_angle,
            straight_max,
            signal_seconds,
            signal_forget,
            protection_angle,
            protection_turn_m,
            protection_closed_m,
            other_speed,
        }),
        sources,
        targets,
    )
}

/// Distância de rede, em metros, de cada origem para cada destino. Sem caminho: infinito.
#[wasm_bindgen]
pub fn walk_distances(edge_offsets: &[u32], edge_to: &[u32], edge_meters: &[f64], points: &[u32]) -> Vec<f64> {
    let nodes = edge_offsets.len().saturating_sub(1);
    network_meters(nodes, edge_offsets, edge_to, edge_meters, points)
}
