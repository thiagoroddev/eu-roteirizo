use anchor_search::search::{search_with, Problem};
use std::time::Instant;

fn main() {
    let deliveries = 63usize;
    let anchors = 120usize;
    let mut first_anchor = Vec::with_capacity(deliveries);
    let mut walk_first_anchor = Vec::with_capacity(deliveries);
    let mut validity_offsets = vec![0u32];
    let mut validity_anchors = Vec::new();
    for delivery in 0..deliveries {
        first_anchor.push((delivery % anchors) as u16);
        walk_first_anchor.push(((delivery + 1) % anchors) as u16);
        let mut row = [0u16; 4];
        for (offset, slot) in row.iter_mut().enumerate() {
            *slot = ((delivery + offset) % anchors) as u16;
        }
        row.sort_unstable();
        let mut previous = u16::MAX;
        for anchor in row {
            if anchor == previous {
                continue;
            }
            validity_anchors.push(anchor);
            previous = anchor;
        }
        validity_offsets.push(validity_anchors.len() as u32);
    }
    let points = anchors + 1;
    let mut duration = vec![0.0; points * points];
    for from in 0..points {
        for to in 0..points {
            duration[from * points + to] = if from == to { 0.0 } else { (from.abs_diff(to) as f64) + 0.25 };
        }
    }
    let problem = Problem {
        n_anchors: anchors,
        first_anchor,
        walk_first_anchor,
        validity_offsets,
        validity_anchors,
        duration,
        point_count: points,
        has_start: true,
        has_end: false,
        stop_overhead: 30.0,
        max_evaluations: 200_000,
        perturbation_rounds: 60,
        seed: 1,
        walk_meters: Vec::new(),
        walking_speed: 1.0,
    };
    let started = Instant::now();
    let outcome = search_with(&problem, |_anchor, members| members.len() as f64);
    let milliseconds = started.elapsed().as_secs_f64() * 1000.0;
    println!(
        "nativo {milliseconds:.1} ms · {} avaliações · {} melhorias · {} perturbações · custo {:.1}",
        outcome.evaluations, outcome.improvements, outcome.rounds, outcome.cost
    );
}
