#!/usr/bin/env python3
"""Render src/pages/quirks.html (the body of /time/quirks/) from src/time/quirks.json.

    python3 tools/time-quirks.py

Every card is in the HTML, so the page reads as a plain list without JavaScript; assets/quirks.js
turns the list into the spinning one-at-a-time deck.
"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / 'src/time/quirks.json').read_text())
TAGS = {'true': ('True story', ''), 'told': ('Often told', ' told'), 'legend': ('Legend', ' legend')}
kinds = data['kinds']
q = data['quirks']
assert len({x['id'] for x in q}) == len(q), 'duplicate quirk id'
for x in q:
    assert x['kind'] in kinds and x['tag'] in TAGS, x['id']
    assert (ROOT / f"assets/time/{x['img']}-1200.webp").exists(), f"missing picture for {x['id']}"

esc = lambda s: html.escape(s, quote=True)
chips = ''.join(f'<button type="button" class="chip" data-kind="{k}" aria-pressed="false">{esc(v)} <span class="n">{sum(1 for x in q if x["kind"] == k)}</span></button>' for k, v in kinds.items())
cards = []
for i, x in enumerate(q):
    label, cls = TAGS[x['tag']]
    cards.append(f'''    <li class="quirk" id="q-{x['id']}" data-kind="{x['kind']}" data-i="{i}">
      <figure class="q-pic"><img src="/assets/time/{x['img']}-1200.webp" srcset="/assets/time/{x['img']}-640.webp 640w, /assets/time/{x['img']}-1200.webp 1200w" sizes="(min-width: 76rem) 72rem, 100vw" width="1200" height="675" loading="lazy" decoding="async" alt="{esc(x['alt'])}"></figure>
      <div class="q-body">
        <p class="q-meta"><span class="tag{cls}">{label}</span> <span class="q-kind">{esc(kinds[x['kind']])}</span> <span class="q-where">{esc(x['where'])}</span></p>
        <h2>{esc(x['title'])}</h2>
        <p class="q-text">{x['text']}</p>
        <a class="q-era" href="/time/#{x['era']}">Find it on the timeline</a>
      </div>
    </li>''')

page = f'''<div class="quirks">
  <header class="wrap q-head">
    <p class="eyebrow"><a href="/time/">Timeline</a> · Quirks</p>
    <h1>Quirks of time</h1>
    <p class="lede">{len(q)} stories of how the measuring of time went sideways. Spin the dial for one at random, or choose a kind. Each is labelled: a true story, one that is often told but unconfirmed, or a legend.</p>
  </header>

  <div class="wrap q-deck" id="deck">
    <div class="q-controls" hidden>
      <button type="button" class="spin" id="spin" aria-describedby="seen">
        <svg class="spin-dial" viewBox="-50 -50 100 100" aria-hidden="true"><circle class="rim" r="46"/><g class="ticks"></g><g class="hand"><line x1="0" y1="6" x2="0" y2="-38"/><circle r="4.5"/></g></svg>
        <span class="spin-label">Spin</span>
      </button>
      <div class="q-side">
        <div class="chips" role="group" aria-label="Kinds of quirk"><button type="button" class="chip" data-kind="all" aria-pressed="true">All <span class="n">{len(q)}</span></button>{chips}</div>
        <p class="seen" id="seen"></p>
        <p class="q-nav"><button type="button" class="btn small" id="prev">Previous</button> <button type="button" class="btn small" id="next">Next</button> <span class="q-count" id="count"></span></p>
      </div>
    </div>
    <ol class="q-list" id="qlist">
{chr(10).join(cards)}
    </ol>
  </div>
  <p class="wrap q-foot muted">The stories come from the project’s sourced catalogue of time oddities. Pictures are original cut-paper illustrations; none contains real text or numbers. <a href="/oddities/">More oddities, told at length</a>.</p>
</div>
'''
(ROOT / 'src/pages/quirks.html').write_text(page)
print(f'wrote src/pages/quirks.html with {len(q)} quirks')
