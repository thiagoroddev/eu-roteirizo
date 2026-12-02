//! Menor distância a pé na malha pedestre. Sem penalidade de conversão: o grafo já é pedestre.

use std::cmp::Ordering;
use std::collections::BinaryHeap;

#[derive(Copy, Clone)]
struct HeapItem {
    node: usize,
    meters: f64,
}

impl PartialEq for HeapItem {
    fn eq(&self, other: &Self) -> bool {
        self.meters == other.meters && self.node == other.node
    }
}

impl Eq for HeapItem {}

impl PartialOrd for HeapItem {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for HeapItem {
    fn cmp(&self, other: &Self) -> Ordering {
        other.meters.total_cmp(&self.meters).then_with(|| self.node.cmp(&other.node))
    }
}

pub fn network_meters(node_count: usize, offsets: &[u32], edge_to: &[u32], edge_meters: &[f64], points: &[u32]) -> Vec<f64> {
    let width = points.len();
    let mut out = vec![f64::INFINITY; width * width];
    for (row, &source) in points.iter().enumerate() {
        let distance = dijkstra(node_count, offsets, edge_to, edge_meters, source as usize);
        for (column, &target) in points.iter().enumerate() {
            out[row * width + column] = distance[target as usize];
        }
    }
    out
}

fn dijkstra(node_count: usize, offsets: &[u32], edge_to: &[u32], edge_meters: &[f64], source: usize) -> Vec<f64> {
    let mut distance = vec![f64::INFINITY; node_count];
    if source >= node_count {
        return distance;
    }
    let mut heap = BinaryHeap::new();
    distance[source] = 0.0;
    heap.push(HeapItem { node: source, meters: 0.0 });
    while let Some(HeapItem { node, meters }) = heap.pop() {
        if meters > distance[node] {
            continue;
        }
        let start = offsets[node] as usize;
        let end = offsets[node + 1] as usize;
        for index in start..end {
            let next = edge_to[index] as usize;
            let candidate = meters + edge_meters[index];
            if candidate < distance[next] {
                distance[next] = candidate;
                heap.push(HeapItem { node: next, meters: candidate });
            }
        }
    }
    distance
}
