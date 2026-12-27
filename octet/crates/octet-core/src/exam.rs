//! Exam practice: a timed set of questions drawn from a chapter or a whole
//! book, scored at the end, with every wrong answer kept so you can go back
//! to the page that taught it.
//!
//! Reading a page and answering its questions as you go is a different thing
//! from sitting an exam. Review (in `review.rs`) spaces single cards out over
//! weeks; this gives you forty questions in one sitting with a clock running,
//! which is the part people are unprepared for.
//!
//! The pass mark is 80%. Cisco scores the real exam out of 1000 and does not
//! publish the cut, but it sits near there, so a pass here means a pass there
//! is plausible, not certain.

use serde::{Deserialize, Serialize};

/// The mark at or above which a sitting counts as a pass, in percent.
pub const PASS: u32 = 80;

/// Seconds a sitting allows per question. The real exam works out near this.
pub const SECONDS_EACH: u32 = 60;

/// How many questions a sitting asks when nothing else is said.
pub const DEFAULT_COUNT: usize = 20;

/// The most a single sitting will ask, however big the scope.
pub const MAX_COUNT: usize = 60;

/// Mock exam sizes. The real exam is about 100 questions in 120 minutes.
pub const MOCK_COUNTS: [usize; 2] = [50, 100];

/// Seconds a mock allows per question: 120 minutes for 100.
pub const MOCK_SECONDS_EACH: u32 = 72;

/// How many questions each domain gets in a paper of `count`, given each
/// domain's `(weight, questions it has)`. Shares follow the weights by largest
/// remainder; a domain that can't fill its share hands it to the others.
pub fn quotas(domains: &[(u32, usize)], count: usize) -> Vec<usize> {
    let total: u64 = domains.iter().map(|d| d.0 as u64).sum();
    let count = count.min(domains.iter().map(|d| d.1).sum());
    if total == 0 {
        return vec![0; domains.len()];
    }
    let mut out: Vec<usize> = domains.iter().map(|d| ((count as u64 * d.0 as u64 / total) as usize).min(d.1)).collect();
    let mut order: Vec<usize> = (0..domains.len()).collect();
    order.sort_by_key(|&i| std::cmp::Reverse((count as u64 * domains[i].0 as u64 % total, domains[i].0)));
    let mut left = count - out.iter().sum::<usize>();
    while left > 0 {
        for &i in &order {
            if left > 0 && out[i] < domains[i].1 {
                out[i] += 1;
                left -= 1;
            }
        }
    }
    out
}

/// A sitting as it comes off the clock, before the store numbers and dates it.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Sitting {
    /// `itn` for a whole book, `itn/5` for one chapter.
    pub scope: String,
    pub title: String,
    pub asked: u32,
    pub correct: u32,
    pub seconds: u32,
    /// Whether the clock ran out before the last question was answered.
    pub ran_out: bool,
    /// The cards answered wrongly, as `page id#block`.
    pub wrong: Vec<String>,
}

/// One finished sitting.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Attempt {
    pub id: u64,
    /// `itn` for a whole book, `itn/5` for one chapter.
    pub scope: String,
    /// What to call it on screen, worked out when the sitting started.
    pub title: String,
    pub asked: u32,
    pub correct: u32,
    /// How long it took, in seconds.
    pub seconds: u32,
    /// Whether the clock ran out before the last question was answered.
    #[serde(default)]
    pub ran_out: bool,
    pub finished: i64,
    /// The cards answered wrongly, as `page id#block`, so the review screen
    /// can send you back to each page.
    #[serde(default)]
    pub wrong: Vec<String>,
}

impl Attempt {
    pub fn score(&self) -> u32 {
        score(self.correct, self.asked)
    }

    pub fn passed(&self) -> bool {
        self.score() >= PASS
    }
}

/// A percentage, rounded to the nearest whole number. No questions is 0.
pub fn score(correct: u32, asked: u32) -> u32 {
    if asked == 0 {
        return 0;
    }
    ((correct as f64 / asked as f64) * 100.0).round() as u32
}

/// How long a sitting of this many questions gets, in seconds.
pub fn limit_seconds(count: usize) -> u32 {
    count as u32 * SECONDS_EACH
}

/// How many to ask: what was asked for, else the default, clamped to what the
/// scope actually holds and to `MAX_COUNT`.
pub fn how_many(asked_for: Option<usize>, available: usize) -> usize {
    asked_for.unwrap_or(DEFAULT_COUNT).clamp(1, MAX_COUNT).min(available)
}

/// Deterministic shuffling, so a seed always gives the same paper. Using the
/// clock as the seed makes each sitting different while keeping tests honest.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        // xorshift64*: small, fast, and good enough to deal questions.
        let mut x = self.0;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.0 = x;
        x.wrapping_mul(0x2545_f491_4f6c_dd1d)
    }
}

/// `count` items from `pool`, shuffled, without repeats.
pub fn pick<T: Clone>(pool: &[T], count: usize, seed: i64) -> Vec<T> {
    let mut rng = Rng(seed as u64 | 1);
    let mut ix: Vec<usize> = (0..pool.len()).collect();
    for i in (1..ix.len()).rev() {
        let j = (rng.next() % (i as u64 + 1)) as usize;
        ix.swap(i, j);
    }
    ix.into_iter().take(count).map(|i| pool[i].clone()).collect()
}

/// Splits `itn/5` into its book and chapter. A bare `itn` is the whole book.
pub fn parse_scope(scope: &str) -> Option<(&str, Option<u32>)> {
    match scope.split_once('/') {
        None => (!scope.is_empty()).then_some((scope, None)),
        Some((book, ch)) => Some((book, Some(ch.parse().ok()?))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scores_round_to_whole_percents() {
        assert_eq!(score(0, 0), 0);
        assert_eq!(score(16, 20), 80);
        assert_eq!(score(2, 3), 67);
        assert_eq!(score(20, 20), 100);
    }

    #[test]
    fn eighty_percent_is_a_pass() {
        let at = |correct, asked| Attempt {
            id: 1,
            scope: "itn".into(),
            title: "t".into(),
            asked,
            correct,
            seconds: 10,
            ran_out: false,
            finished: 0,
            wrong: vec![],
        };
        assert!(at(16, 20).passed());
        assert!(!at(15, 20).passed());
    }

    #[test]
    fn a_sitting_never_asks_more_than_there_is() {
        assert_eq!(how_many(None, 500), DEFAULT_COUNT);
        assert_eq!(how_many(Some(40), 500), 40);
        assert_eq!(how_many(Some(500), 500), MAX_COUNT);
        assert_eq!(how_many(Some(40), 7), 7);
        assert_eq!(how_many(Some(0), 500), 1);
    }

    #[test]
    fn a_mock_follows_the_weights_and_fills_short_domains() {
        let d = |a| [(20, a), (20, 500), (25, 500), (10, 500), (15, 500), (10, 500)];
        assert_eq!(quotas(&d(500), 100), vec![20, 20, 25, 10, 15, 10]);
        let short = quotas(&d(3), 100);
        assert_eq!(short[0], 3);
        assert_eq!(short.iter().sum::<usize>(), 100);
        assert_eq!(quotas(&[(50, 2), (50, 2)], 100), vec![2, 2]);
    }

    #[test]
    fn the_clock_follows_the_question_count() {
        assert_eq!(limit_seconds(20), 1200);
        assert_eq!(limit_seconds(0), 0);
    }

    #[test]
    fn picking_shuffles_without_repeats_and_repeats_for_a_seed() {
        let pool: Vec<u32> = (0..50).collect();
        let a = pick(&pool, 20, 12345);
        let b = pick(&pool, 20, 12345);
        assert_eq!(a, b, "the same seed deals the same paper");
        assert_ne!(a, pick(&pool, 20, 999), "a different seed deals a different one");
        assert_eq!(a.len(), 20);
        let mut sorted = a.clone();
        sorted.sort_unstable();
        sorted.dedup();
        assert_eq!(sorted.len(), 20, "no question asked twice");
        assert_ne!(a, pool[..20].to_vec(), "and it is not just the first twenty");
    }

    #[test]
    fn picking_copes_with_a_small_pool() {
        assert_eq!(pick(&[7u32], 20, 1), vec![7]);
        assert!(pick::<u32>(&[], 20, 1).is_empty());
    }

    #[test]
    fn scopes_name_a_book_or_a_chapter() {
        assert_eq!(parse_scope("itn"), Some(("itn", None)));
        assert_eq!(parse_scope("itn/5"), Some(("itn", Some(5))));
        assert_eq!(parse_scope("itn/x"), None);
        assert_eq!(parse_scope(""), None);
    }
}
