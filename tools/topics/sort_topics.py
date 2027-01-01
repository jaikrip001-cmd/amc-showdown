"""Sorts problems into Algebra, Geometry, Counting & probability and Number theory, by the words in them.

Usage:  python3 sort_topics.py TEXTS.json ../../data/quiz-topics.json

TEXTS.json is {question ID: the problem's text}. MATHCOUNTS has the text in its problems-*.json files; for a set that is
only pictures (AIME, AMC), get it with tesseract first, one picture at a time:  tesseract aime-1983-01.png - --psm 6
IDs are the permanent ones, like "aime1-2020-05" or "mathcounts-2024-state-sprint-04".

The sets in TEXTS.json replace the same tests in the output, and the other tests in it stay. The output has one line for each test,
with one letter for each problem in order: A, G, C, N, or - for one that isn't sorted.

It's a guess from words, so some are wrong. A wrong one can be fixed by hand in the output: change its letter.
"""
import json, os, re, sys

# (points, pattern), for each topic. The topic with the most points wins, and Algebra is what's left when nothing else fits.
RULES = {
    'G': [
        (3, r'\b(triang|rectang|circle|circum|radi(us|i)\b|diameter|polygon|hexagon|pentagon|octagon|quadrilateral|trapezoid|parallelogram|rhomb'
            r'|kite\b|tetrahedr|pyramid|prism|cylind|cone\b|cones\b|conical|sphere|spherical|hemispher|hypotenuse|measure,? in degrees|angles?\b|perimeter|inscribed|tangent to'
            r'|semicirc|chord|bisect|perpendicular|parallel|congruent|vertices of|convex|ellipse|parabola|hyperbola|altitude|dodecag|surface area)'),
        (2, r'\b(area|volume|degrees?\b(?! (fahrenheit|celsius))|square (feet|foot|inch|inches|units?|cent|meters?|yards?|miles)|cubic|diagonal|vertex|vertices'
            r'|coordinates?|slope|midpoint|endpoints?|reflect|rotat|translat|segment|shaded|face diagonal|collinear|equidistant|side length|sides? of|square with|lattice|centroid|equilateral|similar|faces, edges|shadow)'),
        (1, r'\b(line|lines|square|cube|cubes|edge|figure|plane|point|points|length|diagram|height|wide|arc)\b'),
    ],
    'C': [
        (5, r'\b(probabilit|at random|randomly|expected (value|number)|permutation|combinations? of|how many (different|distinct|possible)? ?(ways|paths|routes|outcomes|arrangements|subsets|committees|handshakes|sequences|orders|combinations|codes|outfits))'),
        (4, r'\b(in how many|how many (\w+ ){0,3}(ways|paths|subsets|arrangements|sequences)|number of (\w+ ){0,2}(ways|subsets|arrangements|sequences|paths)|fair coin|toss|flipp?|dice|\bdie\b|odds\b|venn|pigeonhole|guarantee|be certain|to be sure|be arranged|arrangements|committee|handshake|ordered (pairs|triples|quad)|anagram|shake hands|tournament)'),
        (3, r'\b(how many (different|distinct|possible)|how many (squares|triangles|rectangles|segments|lines|diagonals) |can be (formed|made|chosen|selected|colored)|choos\w+|select\w*|neither|deck of|marbles?\b.*\b(draw|drawn|without looking)|drawn|outfit|expected|colou?red|permut|survey\w*.*both|have studied)'),
        (1, r'\b(distinct|arrange|order|letters|cards?|balls?|marbles?|bag|seat|spinner|coins?|subset|game)\b'),
    ],
    'N': [
        (5, r'\b(divisible|divisors?|prime (factor|number)|primes?\b|relatively prime positive integers? [^.]*gcd|greatest common|least common|common (factor|divisor|multiple)|gcf|gcd|lcm|units digit|ones digit|remainder|modulo|divides\b|palindrom|perfect (square|cube|power)|factorial|base[- ](two|three|four|five|six|seven|eight|nine|ten|\d)|number of factors|positive factors|proper factor|terminating|repeating decimal)'),
        (3, r'\b(digits?|multiples?|factors?|consecutive (odd |even |positive )?integers?|integer solutions?|left over|leftover|trailing|\d+ ?!|n ?!|leap year|day of the week|what day)\b'),
        (2, r'\b(odd|even|(least|smallest|largest|greatest) (possible )?(positive )?integer)\b'),
        (1, r'\b(positive integers?|natural numbers?|whole numbers?|integers?)\b'),
    ],
    'A': [
        (4, r'\b(f ?\(x\)|g ?\(x\)|f ?\(\d+\)|function|polynomial|roots? of|quadratic|solve|system of|equations?\b|solutions? (to|of|for)|arithmetic (sequence|progression|series|mean)|geometric (sequence|progression|series|mean)|logarithm|log\b|average|mean\b|median|percent|simplif|value of x|interest|reciprocal|inversely|directly proportional|complex|real numbers?|sin\b|cos\b|tan\b)'),
        (3, r'(%|\$\d|\b(per (hour|minute|second|day|week|gallon|pound|page|mile)|cost|price|paid|speed|rate|ratio|twice as|times as (many|much|old)|years? old|how old|ages?|discount|sale|tax|cents|dollars|hours?|minutes?|dozen|sum of (two|three) numbers|what is the value|expression|evaluate|absolute value|sequence|scale|graph|(three|two|four) consecutive)\b)'),
        (1, r'(=|\b(how much|how many|value|term|total|sum|difference|product|fraction)\b)'),
    ],
}
RULES = {topic: [(points, re.compile(pattern, re.I)) for points, pattern in rules] for topic, rules in RULES.items()}
# what every contest says at the end: it isn't about the topic
BOILERPLATE = re.compile(
    r'(express|give|write) (your|the) answer.*?(\.|$)|round your answer.*?(\.|$)|in simplest (radical )?form|common fraction'
    r'|where (?=.{0,60}relatively prime)[^.]*\.|(\w+,? ){1,4}(and|ana|are) \S+ are relatively prime( positive)?( integers)?|relatively prime( positive)?( integers)?'
    r'|can be (written|expressed) (in the form|as)[^.]*\.|is not divisible by the square of any prime|remainder when .{0,20}is divided by 1000|find m ?\+ ?n', re.I)


def sort_topic(text):
    text = BOILERPLATE.sub(' ', text)
    points = {topic: 0 for topic in RULES}
    for topic, rules in RULES.items():
        for value, pattern in rules:
            # the same word again counts a little, so that one long story doesn't decide it
            found = {m.group(0).lower() for m in pattern.finditer(text)}
            points[topic] += value * min(len(found), 3)
    # "the probability that the point is inside the circle" is counting, and so on: ties go in this order
    best = max(points.values())
    return next(topic for topic in 'CNGA' if points[topic] == best) if best else 'A'


def main(texts, out):
    tests = json.load(open(out, encoding='utf8')) if os.path.exists(out) else {}
    fresh = {}
    for qid, text in json.load(open(texts, encoding='utf8')).items():
        test, num = re.fullmatch(r'(.+)-(\d+)', qid).groups()
        fresh.setdefault(test, {})[int(num)] = sort_topic(text) if len(text.strip()) >= 15 else '-'
    for test, letters in fresh.items():
        tests[test] = ''.join(letters.get(num, '-') for num in range(1, max(letters) + 1))
    with open(out, 'w', encoding='utf8', newline='\n') as f:
        f.write('{\n' + ',\n'.join(f'{json.dumps(test)}: {json.dumps(tests[test])}' for test in sorted(tests)) + '\n}\n')
    print(len(tests), 'tests:', {letter: sum(t.count(letter) for t in tests.values()) for letter in 'AGCN-'})


if __name__ == '__main__':
    main(*sys.argv[1:3])
