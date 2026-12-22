/**
 * Glicko-2 (Mark Glickman, http://www.glicko.net/glicko/glicko2.pdf), one game at a time.
 *
 * Every rating has three numbers: the rating itself (1500 to start), its deviation RD (how unsure it is: 350 to start,
 * lower once there are results) and its volatility (how much it has been jumping around). Each game here is its own
 * rating period, so a rating moves right after every result instead of once a day.
 */

/** Glicko-2's own scale: rating 1500 = 0, and 173.7178 rating points = 1 */
const SCALE = 173.7178;
export const START_RATING = 1500;
export const START_RD = 350;
export const START_VOLATILITY = 0.06;
/** how much the volatility itself may change; Glickman suggests 0.3 to 1.2 */
const TAU = 0.5;
const EPSILON = 0.000001;

export interface Rating {
	rating: number;
	rd: number;
	volatility: number;
}

export function newRating(rating = START_RATING, rd = START_RD, volatility = START_VOLATILITY): Rating {
	return { rating, rd, volatility };
}

function g(phi: number) {
	return 1 / Math.sqrt(1 + 3 * phi * phi / (Math.PI * Math.PI));
}

/** Chance that `a` beats `b` (for a player and a question: the chance they get it right). */
export function expectedScore(a: Rating, b: Rating): number {
	const mu = (a.rating - START_RATING) / SCALE;
	const muB = (b.rating - START_RATING) / SCALE;
	return 1 / (1 + Math.exp(-g(b.rd / SCALE) * (mu - muB)));
}

/**
 * Let the deviation grow back toward START_RD after `periods` rating periods with no games: the longer someone has been
 * away, the less sure their rating is.
 */
export function age(r: Rating, periods: number): Rating {
	if (!(periods > 0)) return r;
	const phi = r.rd / SCALE;
	const rd = Math.min(START_RD, SCALE * Math.sqrt(phi * phi + periods * r.volatility * r.volatility));
	return { ...r, rd };
}

/** The new rating of `r` after one game against `opponent`: score 1 = won (got it right), 0 = lost, 0.5 = draw. */
export function update(r: Rating, opponent: Rating, score: number): Rating {
	const mu = (r.rating - START_RATING) / SCALE;
	const phi = r.rd / SCALE;
	const sigma = r.volatility;
	const muJ = (opponent.rating - START_RATING) / SCALE;
	const gJ = g(opponent.rd / SCALE);
	const E = 1 / (1 + Math.exp(-gJ * (mu - muJ)));
	const v = 1 / (gJ * gJ * E * (1 - E));
	const delta = v * gJ * (score - E);

	// new volatility: the Illinois method from step 5 of Glickman's paper
	const a = Math.log(sigma * sigma);
	const f = (x: number) => {
		const ex = Math.exp(x);
		const d = phi * phi + v + ex;
		return ex * (delta * delta - phi * phi - v - ex) / (2 * d * d) - (x - a) / (TAU * TAU);
	};
	let A = a;
	let B: number;
	if (delta * delta > phi * phi + v) {
		B = Math.log(delta * delta - phi * phi - v);
	} else {
		let k = 1;
		while (f(a - k * TAU) < 0) k++;
		B = a - k * TAU;
	}
	let fA = f(A);
	let fB = f(B);
	for (let i = 0; i < 100 && Math.abs(B - A) > EPSILON; i++) {
		const C = A + (A - B) * fA / (fB - fA);
		const fC = f(C);
		if (fC * fB <= 0) {
			A = B;
			fA = fB;
		} else {
			fA /= 2;
		}
		B = C;
		fB = fC;
	}
	const volatility = Math.exp(A / 2);

	const phiStar = Math.sqrt(phi * phi + volatility * volatility);
	const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
	const muNew = mu + phiNew * phiNew * gJ * (score - E);
	return {
		rating: START_RATING + SCALE * muNew,
		rd: Math.min(START_RD, SCALE * phiNew),
		volatility,
	};
}
