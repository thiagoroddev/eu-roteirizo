//! A* por tempo, um-para-muitos, a mesma conta de `timeAwareAStar.ts` (`searchFrom` sem heurística).
//! A duração devolvida é só o tempo (sem a proteção). A proteção entra na escolha do caminho.

use std::cmp::Ordering;
use std::collections::{BinaryHeap, HashMap};

const EARTH_RADIUS_METERS: f64 = 6_371_000.0;
const DEG_TO_RAD: f64 = std::f64::consts::PI / 180.0;

#[derive(Clone, Copy)]
struct Rule {
    from_way: i64,
    to_way: i64,
    only: bool,
}

#[derive(Clone, Copy)]
struct Edge {
    to: u32,
    meters: f64,
    speed: f64,
    way: i64,
    roundabout: bool,
    no_motor: bool,
}

pub(crate) struct Costs {
    turn_penalty: f64,
    turn_bias: f64,
    oncoming: f64,
    u_turn: f64,
    u_turn_angle: f64,
    #[allow(dead_code)]
    straight_max: f64,
    signal_seconds: f64,
    signal_forget: f64,
    protection_angle: f64,
    protection_turn_m: f64,
    protection_closed_m: f64,
    other_speed: f64,
}

struct Graph {
    lat: Vec<f64>,
    lng: Vec<f64>,
    adj: Vec<Vec<Edge>>,
    junction: Vec<bool>,
    cluster: Vec<i32>,
    centroid_lat: Vec<f64>,
    centroid_lng: Vec<f64>,
    node_rules: Vec<Vec<Rule>>,
    way_rules: HashMap<i64, Vec<Rule>>,
    costs: Costs,
}

#[derive(Clone, Copy, PartialEq, Eq, Hash)]
struct Key {
    node: u32,
    from: u32,
    cluster: i32,
    pending_from: i64,
    pending_via: i64,
}

struct Item {
    priority: f64,
    time: f64,
    node: u32,
    from: u32,
    cluster: i32,
    pending_from: i64,
    pending_via: i64,
    inbound_roundabout: bool,
}

impl PartialEq for Item {
    fn eq(&self, other: &Self) -> bool {
        self.priority == other.priority
    }
}
impl Eq for Item {}
impl PartialOrd for Item {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}
impl Ord for Item {
    fn cmp(&self, other: &Self) -> Ordering {
        other.priority.total_cmp(&self.priority)
    }
}

fn haversine(lat1: f64, lng1: f64, lat2: f64, lng2: f64) -> f64 {
    let d_lat = (lat2 - lat1) * DEG_TO_RAD;
    let d_lng = (lng2 - lng1) * DEG_TO_RAD;
    let h = (d_lat / 2.0).sin().powi(2) + (lat1 * DEG_TO_RAD).cos() * (lat2 * DEG_TO_RAD).cos() * (d_lng / 2.0).sin().powi(2);
    2.0 * EARTH_RADIUS_METERS * h.sqrt().asin()
}

fn signed_turn_angle(lat1: f64, lng1: f64, lat2: f64, lng2: f64, lat3: f64, lng3: f64) -> f64 {
    let v1x = (lng2 - lng1) * (lat1 * DEG_TO_RAD).cos();
    let v1y = lat2 - lat1;
    let v2x = (lng3 - lng2) * (lat2 * DEG_TO_RAD).cos();
    let v2y = lat3 - lat2;
    if v1x.hypot(v1y) == 0.0 || v2x.hypot(v2y) == 0.0 {
        return 0.0;
    }
    let cross = v1x * v2y - v1y * v2x;
    let dot = v1x * v2x + v1y * v2y;
    -(cross.atan2(dot) * 180.0) / std::f64::consts::PI
}

fn turn_angle(lat1: f64, lng1: f64, lat2: f64, lng2: f64, lat3: f64, lng3: f64) -> f64 {
    let v1x = (lng2 - lng1) * (lat1 * DEG_TO_RAD).cos();
    let v1y = lat2 - lat1;
    let v2x = (lng3 - lng2) * (lat2 * DEG_TO_RAD).cos();
    let v2y = lat3 - lat2;
    let mag1 = v1x.hypot(v1y);
    let mag2 = v2x.hypot(v2y);
    if mag1 == 0.0 || mag2 == 0.0 {
        return 0.0;
    }
    let cos = (v1x * v2x + v1y * v2y) / (mag1 * mag2);
    cos.clamp(-1.0, 1.0).acos() * 180.0 / std::f64::consts::PI
}

fn turn_seconds(angle: f64, is_junction: bool, roundabout: bool, costs: &Costs) -> f64 {
    let abs = angle.abs();
    let is_u = abs >= costs.u_turn_angle;
    if !is_junction && !is_u {
        return 0.0;
    }
    let bias = costs.turn_bias;
    let mut seconds = if angle >= 0.0 {
        costs.turn_penalty / (1.0 + (-((13.0 / bias) * (angle / 180.0) - 6.5 * bias)).exp())
    } else {
        costs.turn_penalty / (1.0 + (-(13.0 * bias * (-angle / 180.0) - 6.5 / bias)).exp())
    };
    if roundabout && !is_u {
        seconds = 0.0;
    }
    if angle < 0.0 && !is_u && is_junction && !roundabout {
        seconds += costs.oncoming / (1.0 + (-((13.0 * abs) / 180.0 - 3.25)).exp());
    }
    if is_u {
        seconds += costs.u_turn;
    }
    seconds
}

impl Graph {
    fn way_of(&self, from: u32, to: u32) -> Option<i64> {
        let way = self.adj.get(from as usize)?.iter().find(|edge| edge.to == to)?.way;
        (way >= 0).then_some(way)
    }

    fn turn_allowed(&self, from: Option<u32>, via: u32, to: u32) -> bool {
        let rules = &self.node_rules[via as usize];
        let Some(from) = from else {
            return true;
        };
        if rules.is_empty() {
            return true;
        }
        let (Some(in_way), Some(out_way)) = (self.way_of(from, via), self.way_of(via, to)) else {
            return true;
        };
        for rule in rules {
            if rule.from_way != in_way {
                continue;
            }
            if if rule.only { rule.to_way != out_way } else { rule.to_way == out_way } {
                return false;
            }
        }
        true
    }

    fn advance(&self, pending: Option<(i64, i64)>, from: Option<u32>, via: u32, to: u32) -> Option<Option<(i64, i64)>> {
        if self.way_rules.is_empty() {
            return Some(None);
        }
        let out_way = self.way_of(via, to);
        let in_way = from.and_then(|node| self.way_of(node, via));
        if let Some((from_way, via_way)) = pending {
            if out_way == Some(via_way) {
                return Some(pending);
            }
            for rule in self.way_rules.get(&via_way).into_iter().flatten() {
                if rule.from_way != from_way {
                    continue;
                }
                let out = out_way.unwrap_or(i64::MIN);
                if if rule.only { rule.to_way != out } else { rule.to_way == out } {
                    return None;
                }
            }
        }
        if let (Some(in_way), Some(out_way)) = (in_way, out_way) {
            if in_way != out_way && self.way_rules.get(&out_way).into_iter().flatten().any(|rule| rule.from_way == in_way) {
                return Some(Some((in_way, out_way)));
            }
        }
        Some(None)
    }

    fn one_to_many(&self, source: u32, targets: &[u32]) -> Vec<f64> {
        let mut out = vec![f64::INFINITY; targets.len()];
        let mut goal_at = HashMap::<u32, Vec<usize>>::new();
        for (index, target) in targets.iter().copied().enumerate() {
            if target == source {
                out[index] = 0.0;
            }
            goal_at.entry(target).or_default().push(index);
        }
        let mut pending = goal_at.len();
        let start_cluster = self.cluster[source as usize];
        let mut best: HashMap<Key, f64> = HashMap::new();
        let mut open = BinaryHeap::new();
        let start = Key { node: source, from: u32::MAX, cluster: start_cluster, pending_from: i64::MIN, pending_via: i64::MIN };
        best.insert(start, 0.0);
        open.push(Item {
            priority: 0.0,
            time: 0.0,
            node: source,
            from: u32::MAX,
            cluster: start_cluster,
            pending_from: i64::MIN,
            pending_via: i64::MIN,
            inbound_roundabout: false,
        });
        let mut settled = std::collections::HashSet::new();
        let mut closed_goals = std::collections::HashSet::new();

        while let Some(current) = open.pop() {
            if pending == 0 {
                break;
            }
            let key = Key {
                node: current.node,
                from: current.from,
                cluster: current.cluster,
                pending_from: current.pending_from,
                pending_via: current.pending_via,
            };
            if !settled.insert(key) {
                continue;
            }
            if goal_at.contains_key(&current.node) && closed_goals.insert(current.node) {
                for index in &goal_at[&current.node] {
                    if !out[*index].is_finite() {
                        out[*index] = current.time;
                    }
                }
                pending -= 1;
                if pending == 0 {
                    break;
                }
            }
            let cur_g = *best.get(&key).unwrap_or(&f64::INFINITY);
            let from_node = if current.from == u32::MAX { None } else { Some(current.from) };
            let pending_state = if current.pending_from == i64::MIN { None } else { Some((current.pending_from, current.pending_via)) };
            for edge in &self.adj[current.node as usize] {
                if !self.turn_allowed(from_node, current.node, edge.to) {
                    continue;
                }
                let Some(next_pending) = self.advance(pending_state, from_node, current.node, edge.to) else {
                    continue;
                };
                let (seconds, penalty, next_cluster) = self.step(from_node, current.node, edge, current.cluster, current.inbound_roundabout);
                let (pending_from, pending_via) = next_pending.unwrap_or((i64::MIN, i64::MIN));
                let next = Key { node: edge.to, from: current.node, cluster: next_cluster, pending_from, pending_via };
                if settled.contains(&next) {
                    continue;
                }
                let tentative = cur_g + seconds + penalty;
                if tentative < *best.get(&next).unwrap_or(&f64::INFINITY) {
                    best.insert(next, tentative);
                    open.push(Item {
                        priority: tentative,
                        time: current.time + seconds,
                        node: edge.to,
                        from: current.node,
                        cluster: next_cluster,
                        pending_from,
                        pending_via,
                        inbound_roundabout: edge.roundabout,
                    });
                }
            }
        }
        out
    }

    fn step(&self, from: Option<u32>, node: u32, edge: &Edge, cluster: i32, inbound_roundabout: bool) -> (f64, f64, i32) {
        let travel = edge.meters / edge.speed;
        let mut turn = 0.0;
        if let Some(from) = from {
            let angle = if from == edge.to {
                180.0
            } else {
                signed_turn_angle(self.lat[from as usize], self.lng[from as usize], self.lat[node as usize], self.lng[node as usize], self.lat[edge.to as usize], self.lng[edge.to as usize])
            };
            turn = turn_seconds(angle, self.junction[node as usize], inbound_roundabout || edge.roundabout, &self.costs);
        }
        let mut next_cluster = cluster;
        if next_cluster >= 0 {
            let centroid = next_cluster as usize;
            let dist = haversine(self.lat[edge.to as usize], self.lng[edge.to as usize], self.centroid_lat[centroid], self.centroid_lng[centroid]);
            if dist > self.costs.signal_forget {
                next_cluster = -1;
            }
        }
        let signal_cluster = self.cluster[edge.to as usize];
        let mut charged = false;
        if signal_cluster >= 0 && signal_cluster != next_cluster {
            charged = true;
            next_cluster = signal_cluster;
        } else if signal_cluster >= 0 {
            next_cluster = signal_cluster;
        }
        let seconds = travel + turn + if charged { self.costs.signal_seconds } else { 0.0 };
        let mut penalty = 0.0;
        let meters_to_seconds = 1.0 / self.costs.other_speed;
        if let Some(from) = from {
            if !edge.roundabout
                && turn_angle(self.lat[from as usize], self.lng[from as usize], self.lat[node as usize], self.lng[node as usize], self.lat[edge.to as usize], self.lng[edge.to as usize]) > self.costs.protection_angle
            {
                penalty += self.costs.protection_turn_m * meters_to_seconds;
            }
        }
        if edge.no_motor {
            penalty += self.costs.protection_closed_m * meters_to_seconds;
        }
        (seconds, penalty, next_cluster)
    }
}

/// Durações, uma linha por origem, na ordem de `targets`. Sem caminho: infinito.
pub(crate) fn time_matrix(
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
    costs: Costs,
    sources: &[u32],
    targets: &[u32],
) -> Vec<f64> {
    let n = lat.len();
    let mut adj = vec![Vec::new(); n];
    for node in 0..n {
        let start = edge_offsets[node] as usize;
        let end = edge_offsets[node + 1] as usize;
        for index in start..end {
            adj[node].push(Edge {
                to: edge_to[index],
                meters: edge_meters[index],
                speed: edge_speed[index],
                way: edge_way[index] as i64,
                roundabout: edge_flags[index] & 1 != 0,
                no_motor: edge_flags[index] & 2 != 0,
            });
        }
    }
    let mut node_rules = vec![Vec::new(); n];
    for node in 0..n {
        let start = node_rule_offsets[node] as usize;
        let end = node_rule_offsets[node + 1] as usize;
        for index in start..end {
            node_rules[node].push(Rule {
                from_way: node_rule_from[index] as i64,
                to_way: node_rule_to[index] as i64,
                only: node_rule_only[index] != 0,
            });
        }
    }
    let mut way_rules: HashMap<i64, Vec<Rule>> = HashMap::new();
    for index in 0..way_rule_from.len() {
        way_rules.entry(way_rule_via[index] as i64).or_default().push(Rule {
            from_way: way_rule_from[index] as i64,
            to_way: way_rule_to[index] as i64,
            only: way_rule_only[index] != 0,
        });
    }
    let graph = Graph {
        lat: lat.to_vec(),
        lng: lng.to_vec(),
        adj,
        junction: junction.iter().map(|flag| *flag != 0).collect(),
        cluster: cluster.to_vec(),
        centroid_lat: centroid_lat.to_vec(),
        centroid_lng: centroid_lng.to_vec(),
        node_rules,
        way_rules,
        costs,
    };
    let mut durations = Vec::with_capacity(sources.len() * targets.len());
    for source in sources {
        durations.extend(graph.one_to_many(*source, targets));
    }
    durations
}

pub(crate) struct TimeCostInput {
    pub turn_penalty: f64,
    pub turn_bias: f64,
    pub oncoming: f64,
    pub u_turn: f64,
    pub u_turn_angle: f64,
    pub straight_max: f64,
    pub signal_seconds: f64,
    pub signal_forget: f64,
    pub protection_angle: f64,
    pub protection_turn_m: f64,
    pub protection_closed_m: f64,
    pub other_speed: f64,
}

pub(crate) fn costs_from(input: TimeCostInput) -> Costs {
    Costs {
        turn_penalty: input.turn_penalty,
        turn_bias: input.turn_bias,
        oncoming: input.oncoming,
        u_turn: input.u_turn,
        u_turn_angle: input.u_turn_angle,
        straight_max: input.straight_max,
        signal_seconds: input.signal_seconds,
        signal_forget: input.signal_forget,
        protection_angle: input.protection_angle,
        protection_turn_m: input.protection_turn_m,
        protection_closed_m: input.protection_closed_m,
        other_speed: input.other_speed,
    }
}
