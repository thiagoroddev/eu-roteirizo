//! Busca local da receita Âncoras, no mesmo ordem de movimentos e na mesma semente do TypeScript.

const EPSILON: f64 = 1e-6;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Stop {
    pub anchor: u16,
    pub members: Vec<u16>,
}

#[derive(Clone, Debug)]
pub struct Problem {
    pub n_anchors: usize,
    pub first_anchor: Vec<u16>,
    pub walk_first_anchor: Vec<u16>,
    /// `validity_offsets[d]..validity_offsets[d + 1]` lista as âncoras válidas do endereço `d`, em ordem crescente.
    pub validity_offsets: Vec<u32>,
    pub validity_anchors: Vec<u16>,
    /// Matriz dirigida, linha a linha. Pontos: âncoras, depois a partida (se houver), depois a chegada (se houver).
    pub duration: Vec<f64>,
    pub point_count: usize,
    pub has_start: bool,
    pub has_end: bool,
    pub stop_overhead: f64,
    pub max_evaluations: u32,
    pub perturbation_rounds: u32,
    pub seed: u32,
    /// Metros arredondados entre âncoras e frentes dos endereços. Vazio: a caminhada vem do callback.
    pub walk_meters: Vec<f64>,
    pub walking_speed: f64,
}

#[derive(Clone, Debug)]
pub struct Outcome {
    pub stops: Vec<Stop>,
    pub cost: f64,
    pub evaluations: u32,
    pub rounds: u32,
    pub improvements: u32,
    pub budget_reached: bool,
}

struct Stopped;

/// Segundos do circuito âncora → endereços → âncora. Até 4 endereços, a melhor ordem; acima disso, a ordem recebida.
fn circuit_seconds(problem: &Problem, anchor: u16, members: &[u16]) -> f64 {
    if members.is_empty() {
        return 0.0;
    }
    let speed = if problem.walking_speed > 0.0 { problem.walking_speed } else { 1.0 };
    let width = problem.n_anchors + problem.first_anchor.len();
    let mut best = f64::INFINITY;
    let mut consider = |order: &[u16]| {
        let mut total = 0.0;
        let mut previous = anchor as usize;
        for &member in order {
            let next = problem.n_anchors + member as usize;
            let leg = problem.walk_meters[previous * width + next];
            if !leg.is_finite() {
                return;
            }
            total += leg;
            previous = next;
        }
        let back = problem.walk_meters[previous * width + anchor as usize];
        if !back.is_finite() {
            return;
        }
        let seconds = (total + back) / speed;
        if seconds < best {
            best = seconds;
        }
    };
    if members.len() > 4 {
        consider(members);
    } else {
        let mut order = members.to_vec();
        permute(&mut order, 0, &mut consider);
    }
    best
}

fn permute(items: &mut [u16], start: usize, visit: &mut impl FnMut(&[u16])) {
    if start == items.len() {
        visit(items);
        return;
    }
    for index in start..items.len() {
        items.swap(start, index);
        permute(items, start + 1, visit);
        items.swap(start, index);
    }
}

/// O mesmo gerador da receita: `seed = (seed + 0x6d2b79f5) >>> 0` e o hash com `Math.imul`.
fn next_unit(seed: &mut u32) -> f64 {
    *seed = seed.wrapping_add(0x6d2b79f5);
    let t0 = *seed;
    let t1 = (t0 ^ (t0 >> 15)).wrapping_mul(t0 | 1);
    let mixed = (t1 ^ (t1 >> 7)).wrapping_mul(t1 | 61);
    let t2 = t1 ^ t1.wrapping_add(mixed);
    let out = t2 ^ (t2 >> 14);
    f64::from(out) / 4294967296.0
}

pub fn search_with(problem: &Problem, mut walk: impl FnMut(u16, &[u16]) -> f64) -> Outcome {
    let mut engine = Engine {
        problem,
        walk: &mut walk,
        cache: std::collections::HashMap::new(),
        scratch: Vec::new(),
        evaluations: 0,
        improvements: 0,
        stopped: false,
        seed: if problem.seed == 0 { 1 } else { problem.seed },
    };
    let mut best: Option<(Vec<Stop>, f64)> = None;
    let starts = [engine.construct(true), engine.construct(false)];
    for start in starts {
        let found = engine.local_search(start);
        let replace = best.as_ref().map(|(_, cost)| found.1 < cost - EPSILON).unwrap_or(true);
        if replace {
            best = Some(found);
        }
        if engine.stopped {
            break;
        }
    }
    let mut rounds = 0u32;
    while rounds < problem.perturbation_rounds && !engine.stopped {
        let base = best.as_ref().expect("a construção produz uma rota").0.clone();
        let perturbed = engine.perturb(&base);
        let found = engine.local_search(perturbed);
        if found.1 < best.as_ref().unwrap().1 - EPSILON {
            best = Some(found);
        }
        rounds += 1;
    }
    let (stops, cost) = best.unwrap_or_else(|| (Vec::new(), 0.0));
    Outcome {
        stops,
        cost,
        evaluations: engine.evaluations,
        rounds,
        improvements: engine.improvements,
        budget_reached: engine.stopped,
    }
}

struct Engine<'a, F> {
    problem: &'a Problem,
    walk: F,
    cache: std::collections::HashMap<(u16, Vec<u16>), f64>,
    scratch: Vec<u16>,
    evaluations: u32,
    improvements: u32,
    stopped: bool,
    seed: u32,
}

impl<'a, F: FnMut(u16, &[u16]) -> f64> Engine<'a, F> {
    fn random(&mut self) -> f64 {
        next_unit(&mut self.seed)
    }

    fn pick_index(&mut self, len: usize) -> usize {
        (self.random() * len as f64).floor() as usize
    }

    fn allows(&self, delivery: u16, anchor: u16) -> bool {
        let start = self.problem.validity_offsets[delivery as usize] as usize;
        let end = self.problem.validity_offsets[delivery as usize + 1] as usize;
        self.problem.validity_anchors[start..end].binary_search(&anchor).is_ok()
    }

    fn valid_for(&self, members: &[u16]) -> Vec<u16> {
        (0..self.problem.n_anchors)
            .filter(|&anchor| members.iter().all(|&member| self.allows(member, anchor as u16)))
            .map(|anchor| anchor as u16)
            .collect()
    }

    fn point_of_anchor(&self, anchor: u16) -> usize {
        anchor as usize
    }

    fn start_index(&self) -> Option<usize> {
        self.problem.has_start.then_some(self.problem.n_anchors)
    }

    fn end_index(&self) -> Option<usize> {
        self.problem.has_end.then_some(self.problem.n_anchors + usize::from(self.problem.has_start))
    }

    fn leg(&self, from: usize, to: usize) -> f64 {
        self.problem.duration[from * self.problem.point_count + to]
    }

    fn walk_seconds(&mut self, anchor: u16, members: &[u16]) -> f64 {
        self.scratch.clear();
        self.scratch.extend_from_slice(members);
        self.scratch.sort_unstable();
        let key = (anchor, self.scratch.clone());
        if let Some(seconds) = self.cache.get(&key) {
            return *seconds;
        }
        let seconds = if self.problem.walk_meters.is_empty() {
            (self.walk)(anchor, &self.scratch)
        } else {
            circuit_seconds(self.problem, anchor, &self.scratch)
        };
        self.cache.insert(key, seconds);
        seconds
    }

    fn cost(&mut self, route: &[Stop]) -> f64 {
        let mut total = route.len() as f64 * self.problem.stop_overhead;
        let mut previous = self.start_index();
        for stop in route {
            let id = self.point_of_anchor(stop.anchor);
            if let Some(from) = previous {
                total += self.leg(from, id);
            }
            total += self.walk_seconds(stop.anchor, &stop.members);
            previous = Some(id);
        }
        if let (Some(end), Some(from)) = (self.end_index(), previous) {
            total += self.leg(from, end);
        }
        total
    }

    fn evaluate(&mut self, route: &[Stop]) -> Result<f64, Stopped> {
        if self.evaluations >= self.problem.max_evaluations {
            self.stopped = true;
            return Err(Stopped);
        }
        self.evaluations += 1;
        Ok(self.cost(route))
    }

    fn apply_best(&mut self, route: &mut Vec<Stop>, current: &mut f64, options: Vec<Vec<Stop>>) -> Result<bool, Stopped> {
        let mut best: Option<(Vec<Stop>, f64)> = None;
        for candidate in options {
            let cost = self.evaluate(&candidate)?;
            let bar = best.as_ref().map(|(_, cost)| *cost).unwrap_or(*current);
            if cost < bar - EPSILON {
                best = Some((candidate, cost));
            }
        }
        let Some((chosen, cost)) = best else {
            return Ok(false);
        };
        *route = chosen;
        *current = cost;
        self.improvements += 1;
        Ok(true)
    }

    fn construct(&mut self, first: bool) -> Vec<Stop> {
        let mut pending: Vec<u16> = (0..self.problem.first_anchor.len() as u16).collect();
        let mut built = Vec::new();
        while !pending.is_empty() {
            let mut best: Option<(f64, usize, usize)> = None;
            for (pick, &id) in pending.iter().enumerate() {
                let anchor = if first { self.problem.first_anchor[id as usize] } else { self.problem.walk_first_anchor[id as usize] };
                let stop = Stop { anchor, members: vec![id] };
                for at in 0..=built.len() {
                    let mut candidate = Vec::with_capacity(built.len() + 1);
                    candidate.extend_from_slice(&built[..at]);
                    candidate.push(stop.clone());
                    candidate.extend_from_slice(&built[at..]);
                    let cost = self.cost(&candidate);
                    if best.map(|(so_far, _, _)| cost < so_far - EPSILON).unwrap_or(true) {
                        best = Some((cost, at, pick));
                    }
                }
            }
            let (_, at, pick) = best.expect("há uma posição para inserir");
            let id = pending.remove(pick);
            let anchor = if first { self.problem.first_anchor[id as usize] } else { self.problem.walk_first_anchor[id as usize] };
            built.insert(at, Stop { anchor, members: vec![id] });
        }
        built
    }

    fn local_search(&mut self, initial: Vec<Stop>) -> (Vec<Stop>, f64) {
        let mut route = initial;
        let mut current = self.cost(&route);
        if self.sweep_until_stable(&mut route, &mut current).is_err() {
            self.stopped = true;
        }
        (route, current)
    }

    fn sweep_until_stable(&mut self, route: &mut Vec<Stop>, current: &mut f64) -> Result<(), Stopped> {
        while self.sweep(route, current)? {}
        Ok(())
    }

    fn sweep(&mut self, route: &mut Vec<Stop>, current: &mut f64) -> Result<bool, Stopped> {
        let mut improved = false;
        let mut i = 0;
        while i < route.len() {
            let members = route[i].members.clone();
            let mut rest = route.clone();
            rest.remove(i);
            let mut options = Vec::new();
            for anchor in self.valid_for(&members) {
                let stop = Stop { anchor, members: members.clone() };
                for at in 0..=rest.len() {
                    let mut candidate = rest.clone();
                    candidate.insert(at, stop.clone());
                    options.push(candidate);
                }
            }
            improved = self.apply_best(route, current, options)? || improved;
            i += 1;
        }

        i = 0;
        while i < route.len() {
            let mut member_at = 0;
            while member_at < route[i].members.len() {
                let member = route[i].members[member_at];
                let mut options = Vec::new();
                for j in 0..route.len() {
                    if j == i {
                        continue;
                    }
                    let mut members = route[j].members.clone();
                    members.push(member);
                    let anchors = self.valid_for(&members);
                    if anchors.is_empty() {
                        continue;
                    }
                    let base = without_member(route, i, member);
                    let removed_empty = route[i].members.len() == 1;
                    let index = if removed_empty && i < j { j - 1 } else { j };
                    for anchor in anchors {
                        let mut candidate = base.clone();
                        candidate[index] = Stop { anchor, members: members.clone() };
                        options.push(candidate);
                    }
                }
                if self.apply_best(route, current, options)? {
                    improved = true;
                    break;
                }
                member_at += 1;
            }
            i += 1;
        }

        i = 0;
        while i < route.len() {
            if route[i].members.len() >= 2 {
                let members = route[i].members.clone();
                for member in members {
                    let rest = without_member(route, i, member);
                    let mut options = Vec::new();
                    for anchor in self.valid_for(&[member]) {
                        let stop = Stop { anchor, members: vec![member] };
                        for at in 0..=rest.len() {
                            let mut candidate = rest.clone();
                            candidate.insert(at, stop.clone());
                            options.push(candidate);
                        }
                    }
                    if self.apply_best(route, current, options)? {
                        improved = true;
                        break;
                    }
                }
            }
            i += 1;
        }

        for size in [2usize, 3] {
            let mut block_at = 0;
            while block_at + size <= route.len() {
                let block = route[block_at..block_at + size].to_vec();
                let mut rest = Vec::with_capacity(route.len() - size);
                rest.extend_from_slice(&route[..block_at]);
                rest.extend_from_slice(&route[block_at + size..]);
                let mut options = Vec::new();
                for at in 0..=rest.len() {
                    if at == block_at {
                        continue;
                    }
                    let mut candidate = Vec::with_capacity(route.len());
                    candidate.extend_from_slice(&rest[..at]);
                    candidate.extend_from_slice(&block);
                    candidate.extend_from_slice(&rest[at..]);
                    options.push(candidate);
                }
                improved = self.apply_best(route, current, options)? || improved;
                block_at += 1;
            }
        }

        i = 0;
        while i + 1 < route.len() {
            let mut options = Vec::new();
            for j in (i + 1)..route.len() {
                let mut candidate = Vec::with_capacity(route.len());
                candidate.extend_from_slice(&route[..i]);
                candidate.extend(route[i..=j].iter().rev().cloned());
                candidate.extend_from_slice(&route[j + 1..]);
                options.push(candidate);
            }
            improved = self.apply_best(route, current, options)? || improved;
            i += 1;
        }
        Ok(improved)
    }

    fn perturb(&mut self, base: &[Stop]) -> Vec<Stop> {
        let mut next = base.to_vec();
        for _ in 0..2 {
            let i = self.pick_index(next.len());
            let stop = next[i].clone();
            let kind = self.pick_index(3);
            if kind == 0 {
                let mut rest = next.clone();
                rest.remove(i);
                let anchors = self.valid_for(&stop.members);
                let anchor = anchors[self.pick_index(anchors.len())];
                let inserted = Stop { anchor, members: stop.members };
                let at = self.pick_index(rest.len() + 1);
                rest.insert(at, inserted);
                next = rest;
            } else if kind == 1 && next.len() > 1 {
                let member = stop.members[self.pick_index(stop.members.len())];
                let mut targets = Vec::new();
                for (j, candidate) in next.iter().enumerate() {
                    if j == i {
                        continue;
                    }
                    let mut members = candidate.members.clone();
                    members.push(member);
                    let anchors = self.valid_for(&members);
                    if !anchors.is_empty() {
                        targets.push((j, anchors));
                    }
                }
                if targets.is_empty() {
                    continue;
                }
                let (target, anchors) = targets[self.pick_index(targets.len())].clone();
                let anchor = anchors[self.pick_index(anchors.len())];
                next = next
                    .iter()
                    .enumerate()
                    .filter_map(|(j, candidate)| {
                        if j == target {
                            let mut members = candidate.members.clone();
                            members.push(member);
                            Some(Stop { anchor, members })
                        } else if j == i {
                            let members: Vec<u16> = candidate.members.iter().copied().filter(|item| *item != member).collect();
                            (!members.is_empty()).then_some(Stop { anchor: candidate.anchor, members })
                        } else {
                            Some(candidate.clone())
                        }
                    })
                    .collect();
            } else if stop.members.len() > 1 {
                let member = stop.members[self.pick_index(stop.members.len())];
                let mut rest = next.clone();
                rest[i].members.retain(|item| *item != member);
                let anchors = self.valid_for(&[member]);
                let anchor = anchors[self.pick_index(anchors.len())];
                let at = self.pick_index(rest.len() + 1);
                rest.insert(at, Stop { anchor, members: vec![member] });
                next = rest;
            } else {
                let mut rest = next.clone();
                rest.remove(i);
                let at = self.pick_index(rest.len() + 1);
                rest.insert(at, stop);
                next = rest;
            }
        }
        next
    }
}

fn without_member(route: &[Stop], index: usize, member: u16) -> Vec<Stop> {
    route
        .iter()
        .enumerate()
        .filter_map(|(k, stop)| {
            if k != index {
                return Some(stop.clone());
            }
            let members: Vec<u16> = stop.members.iter().copied().filter(|item| *item != member).collect();
            (!members.is_empty()).then_some(Stop { anchor: stop.anchor, members })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_semente_bate_com_o_javascript() {
        let mut seed = 1u32;
        let got = [next_unit(&mut seed), next_unit(&mut seed), next_unit(&mut seed), next_unit(&mut seed), next_unit(&mut seed), next_unit(&mut seed)];
        let expected = [0.627073940588, 0.002735721180, 0.527447039960, 0.981050967472, 0.968377898214, 0.281103502959];
        for (got, expected) in got.iter().zip(expected) {
            assert!((got - expected).abs() < 1e-12, "{got} != {expected}");
        }
    }
}
