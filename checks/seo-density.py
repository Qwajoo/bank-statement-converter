"""Check the initial visible <main> text of the built static pages.

Run with no arguments for all pages, or pass home, excel and/or tally.
Visibility is based on explicit HTML and inline styles, closed disclosures,
and standard hiding utilities, not a browser CSS cascade or hydrated state.
English tokens are ASCII letters with optional internal apostrophes; case
and curly apostrophes are normalized. Phrases require adjacent tokens with
only whitespace between them, in the same text block.
"""

import argparse
from collections import Counter
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
import re


# Fixed function words: articles, determiners, prepositions, conjunctions,
# pronouns, auxiliaries and grammatical particles. Used only for the cap,
# never to filter the denominator or bypass named keyword checks.
STOP_WORDS = frozenset("""
a an the this that these those each every either neither both all any some no
of to in on at by for from with without about above across after against along
among around as before behind below beneath beside between beyond during
inside into near off onto out over past per through throughout toward towards
under underneath until up upon via within than and but or nor so yet if then
because although though unless while whereas whether when where wherever how
why what whatever which whichever who whom whose whoever i me my mine myself
we us our ours ourselves you your yours yourself yourselves he him his himself
she her hers herself it its itself they them their theirs themselves here there
is am are was were be been being do does did doing done have has had having
can could may might must shall should will would not also only even just too
more most much many less least few fewer other another such same own again
""".split())

# Density limits in tenths of a percentage point, so comparisons are exact.
GLOBAL_WORDS = (2100, 2900)
GLOBAL_DENSITY = (10, 28)
CONTENT_CAP = 30


@dataclass(frozen=True)
class Page:
    path: str
    words: tuple
    keywords: dict
    primary: tuple = ()


PAGES = {
    "home": Page("index.html", (2200, 2800), {
        "bank": (12, 25), "statement": (12, 25), "converter": (10, 20),
        "bank statement": (10, 25), "statement converter": (10, 25),
    }, ("bank statement converter", 14, 22)),
    "excel": Page("guides/convert-bank-statement-to-excel/index.html", (2300, 2900), {
        "bank": (12, 25), "statement": (12, 25), "excel": (12, 25),
        "bank statement": (12, 25), "to excel": (10, 20),
    }),
    "tally": Page("guides/bank-statement-to-tally-xml-converter/index.html", (2300, 2900), {
        "bank": (12, 25), "statement": (12, 25), "tally": (12, 25), "xml": (12, 25),
        "bank statement": (10, 25), "tally xml": (10, 25),
    }),
}

WORD = re.compile(r"(?<!\w)[A-Za-z]+(?:['’][A-Za-z]+)*(?!\w)")
VOID = frozenset("area base br col embed hr img input link meta param source track wbr".split())
BLOCK = frozenset("""
address article aside blockquote br caption dd details dialog div dl dt fieldset
figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr li main menu
nav ol p pre section summary table tbody td th thead tfoot tr ul
""".split())
NON_RENDERED = frozenset("head script style template noscript".split())
HIDDEN_UTILITIES = frozenset("hidden invisible sr-only visually-hidden".split())


def inline_hidden(style):
    values = {}
    style = re.sub(r"/\*.*?\*/", "", style.lower(), flags=re.S)
    for declaration in style.split(';'):
        name, separator, value = declaration.partition(':')
        if not separator:
            continue
        name = name.strip()
        value, important = re.subn(r"\s*!\s*important\s*$", "", value)
        if important or not values.get(name, ('', False))[1]:
            values[name] = (value.strip(), bool(important))
    return any(values.get(name, ('', False))[0] in hidden_values for name, hidden_values in (
        ('display', {'none'}), ('visibility', {'hidden', 'collapse'}),
        ('content-visibility', {'hidden'}), ('opacity', {'0', '0.0', '0%'}),
    ))


@dataclass
class Element:
    tag: str
    hidden: bool
    in_main: bool
    closed_details: bool = False
    summary_seen: bool = False


class MainText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.has_main = False
        self.blocks = []
        self.pending = []

    def break_text(self):
        if self.pending:
            self.blocks.append(''.join(self.pending))
            self.pending.clear()

    def start(self, tag, attributes, self_closing=False):
        attrs = {name: value or '' for name, value in attributes}
        parent = self.stack[-1] if self.stack else None
        folded = bool(parent and parent.closed_details)
        if folded and tag == 'summary' and not parent.summary_seen:
            folded = False
            parent.summary_seen = True
        # aria-hidden alone affects accessibility, not visual visibility.
        hidden = ((parent is not None and parent.hidden) or folded
                  or tag in NON_RENDERED or 'hidden' in attrs
                  or (tag == 'dialog' and 'open' not in attrs)
                  or bool(HIDDEN_UTILITIES.intersection(attrs.get('class', '').split()))
                  or inline_hidden(attrs.get('style', '')))
        in_main = tag == 'main' or bool(parent and parent.in_main)
        if tag == 'main' and not hidden:
            self.has_main = True
        if in_main and not hidden and tag in BLOCK:
            self.break_text()
        if tag not in VOID and not self_closing:
            self.stack.append(Element(tag, hidden, in_main, tag == 'details' and 'open' not in attrs))

    def handle_starttag(self, tag, attrs):
        self.start(tag, attrs)

    def handle_startendtag(self, tag, attrs):
        self.start(tag, attrs, self_closing=True)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            element = self.stack[index]
            if element.tag == tag:
                if element.in_main and not element.hidden and tag in BLOCK:
                    self.break_text()
                del self.stack[index:]
                return

    def handle_data(self, data):
        if self.stack:
            element = self.stack[-1]
            if element.in_main and not element.hidden and not element.closed_details:
                self.pending.append(data)


def count_text(blocks):
    counts = (Counter(), Counter(), Counter())
    total = 0
    for text in blocks:
        previous_end = 0
        tail = []
        for match in WORD.finditer(text):
            if not text[previous_end:match.start()].isspace():
                tail.clear()
            previous_end = match.end()
            word = match.group().lower().replace('’', "'")
            total += 1
            tail = (tail + [word])[-3:]
            for width in range(1, len(tail) + 1):
                counts[width - 1][' '.join(tail[-width:])] += 1
    return total, counts


def check_page(key, page, dist):
    print(f'[{key}] {page.path}')
    path = dist / page.path
    try:
        html = path.read_text(encoding='utf-8')
    except (OSError, UnicodeError) as error:
        print(f'  FAIL: cannot read built HTML: {error}')
        return False
    parser = MainText()
    parser.feed(html)
    parser.close()
    parser.break_text()
    if not parser.has_main:
        print('  FAIL: missing visible <main>')
        return False
    total, counts = count_text(parser.blocks)
    print(f'  English words: {total}')
    errors = []
    for label, (low, high) in (('page', page.words), ('global', GLOBAL_WORDS)):
        if not low <= total <= high:
            errors.append(f'{label} word count {total} outside {low}–{high}')
    for keyword, limits in page.keywords.items():
        width = len(keyword.split())
        count = counts[width - 1][keyword]
        weighted = count * width
        density = f'{100 * weighted / total:.3f}%' if total else 'n/a'
        print(f'  {keyword}: {count} occurrences, {density}')
        for label, (low, high) in (('page', limits), ('global', GLOBAL_DENSITY)):
            if not total or not low * total <= weighted * 1000 <= high * total:
                errors.append(f'{keyword}: {density} outside {label} range {low / 10:.1f}%–{high / 10:.1f}%')
    if page.primary:
        phrase, low, high = page.primary
        count = counts[2][phrase]
        print(f'  {phrase}: {count} occurrences (expected {low}–{high})')
        if not low <= count <= high:
            errors.append(f'{phrase}: {count} outside {low}–{high} occurrences')
    over = [(word, count) for word, count in counts[0].items()
            if word not in STOP_WORDS and count * 1000 > CONTENT_CAP * total]
    over.sort(key=lambda pair: (-pair[1], pair[0]))
    if over:
        print('  Content words above 3.0%:')
        for word, count in over:
            print(f'    {word}: {count} occurrences, {100 * count / total:.3f}%')
        errors.append('content-word density exceeds 3.0%')
    else:
        print('  Content words above 3.0%: none')
    for error in errors:
        print(f'  FAIL: {error}')
    if not errors:
        print('  PASS')
    return not errors


def main():
    cli = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    cli.add_argument('pages', nargs='*', metavar='PAGE', help='home, excel, tally (default: all)')
    cli.add_argument('--dist', type=Path, default=Path(__file__).resolve().parents[1] / 'dist',
                     help='directory containing the static export (default: repository dist)')
    args = cli.parse_args()
    for key in args.pages:
        if key not in PAGES:
            cli.error(f'unknown page {key!r}; choose from {", ".join(PAGES)}')
    results = [check_page(key, PAGES[key], args.dist) for key in dict.fromkeys(args.pages or PAGES)]
    return 0 if all(results) else 1


if __name__ == '__main__':
    raise SystemExit(main())
