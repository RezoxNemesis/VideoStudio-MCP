#!/usr/bin/env python3
"""Caption tracks (English, Hindi) and upload details for the film and its two Shorts, timed from cues.json + spoken.json.
python3 meta.py  ->  out/pub/{long,shortA,shortB}/{en.srt,hi.srt,job.json}"""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); C = json.load(open(f'{H}/cues.json')); SP = json.load(open(f'{H}/spoken.json'))
TXT = {  # id: (who, English, Hindi)
 'hello': ('k', 'Hello, Future Me?', 'हेलो, भविष्य वाले मैं?'), 'yes': ('a', 'Yes?', 'हाँ?'), 'pilot': ('k', 'Are we a PILOT??', 'क्या हम पायलट बन गए??'),
 'slides': ('a', 'We make slides.', 'हम "स्लाइड्स" बनाते हैं।'), 'park': ('k', 'Like in a PARK?!', 'पार्क वाली फिसलपट्टी?!'), 'wish': ('a', 'I wish.', 'काश।'),
 'happy': ('k', 'Are we happy?', 'क्या हम खुश हैं?'), 'ye': ('a', 'Ye—', 'हाँ—'), 'forgot': ('a', 'I forgot how.', 'मैं भूल गया, कैसे।'),
 'hw': ('k', 'HOMEWORK:', 'होमवर्क:'), 'h1': ('k', '1. Make a plane.', '1. एक हवाई जहाज़ बनाओ।'), 'h2': ('k', '2. Throw it.', '2. उसे उड़ाओ।'), 'h3': ('k', '3. SMILE.', '3. मुस्कुराओ।'), 'grade': ('k', '10/10', '10/10') }
WHO = {'en': {'k': 'Boy, 2011', 'a': 'Man, 2026'}, 'hi': {'k': 'बच्चा, 2011', 'a': 'वही, 2026'}}
NARR = {'n1': ('At two in the morning, my old school notebook started writing to me.', 'रात के दो बजे, मेरी पुरानी स्कूल की कॉपी मुझे लिखने लगी।'),
        'n3': ('He was ten years old. And he had just given me homework.', 'वो दस साल का था। और उसने मुझे होमवर्क दे दिया था।'),
        'n4': ('What would your ten-year-old self ask you?', 'आपका दस साल वाला "आप"... आपसे क्या पूछता?')}
def items():
    """[t0, t1, kind, ids]: a written line is captioned where it can be READ: as it appears on the other one's page; "Are we happy?" also while the boy writes it"""
    out, lst = [], {}
    for e in C['ev']:
        if e['kind'] == 'ghost' and e['what'] in TXT:
            if e['what'] in ('hw', 'h1', 'h2', 'h3'): lst.setdefault(e['shot'], []).append(e); continue
            out.append([e['a'] + 0.25, e['b'] + 1.7, 'w', [e['what']]])
        if e['kind'] == 'write' and e['what'] in ('happy', 'hw', 'ye'): out.append([e['a'] + 0.6, e['b'] + 0.9, 'w', [e['what']]])
    for sh, es in lst.items(): out.append([es[0]['a'] + 0.25, es[-1]['b'] + 2.2, 'w', ['hw'] + [x['what'] for x in es if x['what'] != 'hw']])      # the list of three arrives as one block under its heading
    for name, a, b in SP['spoken']: out.append([a, b + 0.25, 'n', [name.replace('_hi', '')]])
    out.sort(key=lambda x: x[0]); return out
def text_of(it, lang):
    k = 0 if lang == 'en' else 1
    if it[2] == 'n': return NARR[it[3][0]][k]
    ids = it[3]; who = TXT[ids[0]][0]
    return f"[{WHO[lang][who]}] " + (TXT[ids[0]][1 + k] if len(ids) == 1 else TXT[ids[0]][1 + k] + '\n' + '  '.join(TXT[i][1 + k] for i in ids[1:]))
def ts(t): t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60; return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)) % 1000:03d}"
def srt(lang, a=0.0, b=1e9, shift=0.0):
    rows = [[it[0], it[1], text_of(it, lang)] for it in items()]; m = []
    for r in rows:      # two things at one moment (the narrator speaks while the page writes) share a caption; otherwise the earlier one makes way
        if m and r[0] - m[-1][0] < 1.2 and r[0] < m[-1][1]: m[-1][1] = max(m[-1][1], r[1]); m[-1][2] += '\n' + r[2]; continue
        if m and m[-1][1] > r[0] - 0.05: m[-1][1] = r[0] - 0.05
        m.append(r)
    n, out = 0, []
    for t0, t1, text in m:
        if t1 <= a + 0.3 or t0 >= b - 0.3 or min(t1, b) - max(t0, a) < 1.0: continue      # a caption the cut leaves under a second of is dropped
        n += 1; out.append(f"{n}\n{ts(max(t0, a) - a + shift)} --> {ts(min(t1, b) - a + shift)}\n{text}\n")
    return '\n'.join(out)
TAGS = ['animation', 'animated short film', 'short film', 'letter to my younger self', 'future me', 'inner child', 'emotional story', 'heart touching', 'wholesome', '3d animation', 'paper plane', 'childhood', 'growing up', 'made with code', 'VideoStudio']
FILM_URL = "https://youtu.be/gBNxIjZVEaU"      # the long film (known once it is uploaded); the Shorts point at it
CREDIT = "Made entirely with code in VideoStudio 2: every frame, the music and the sound are original. The narrator is a computer voice (VolTune). No real people, places or brands."
LONG = {
 'title': 'My 10-Year-Old Self Gave Me Homework at 2 A.M.',
 'description': "At 2 a.m. an old school notebook starts writing by itself. On the other side of the page is a ten-year-old boy in 2011, and he has questions for the man he became.\n\nAre we a pilot? Are we happy?\n\nA short animated film about the kid you used to be, and the one piece of homework he would give you.\n\nSubtitles: English and Hindi (tap CC). The Hindi track translates the handwriting.\n\nWhat would YOUR ten-year-old self ask you? Tell me in the comments.\n\n" + CREDIT + "\n\n#animation #shortfilm #animatedshort #innerchild #futureme",
 'hi': {'title': 'मेरे 10 साल वाले "मैं" ने मुझे होमवर्क दे दिया', 'description': "रात के दो बजे एक पुरानी स्कूल की कॉपी अपने आप लिखने लगती है। पन्ने के उस पार 2011 का एक दस साल का बच्चा है, और उसके पास उस आदमी के लिए सवाल हैं जो वो बड़ा होकर बना।\n\nक्या हम पायलट बन गए? क्या हम खुश हैं?\n\nएक छोटी एनिमेटेड फ़िल्म: उस बच्चे के बारे में जो आप कभी थे, और उस एक होमवर्क के बारे में जो वो आपको देता।\n\nसबटाइटल: हिंदी और अंग्रेज़ी (CC दबाएँ)। हिंदी ट्रैक में लिखावट का अनुवाद है।\n\nआपका दस साल वाला \"आप\" आपसे क्या पूछता? कमेंट में बताइए।\n\nपूरी फ़िल्म कोड से बनी है (VideoStudio 2): हर फ़्रेम, संगीत और आवाज़ें ओरिजिनल हैं। नैरेटर की आवाज़ कंप्यूटर की है (VolTune)।\n\n#animation #shortfilm #innerchild"},
 'comment': "If your 10-year-old self could send you ONE question tonight, what would it be? ✏️\n(Mine would ask why we still do not have a dog.)" }
SHORTS = {
 'shortA': {'title': 'My Old Notebook Wrote Back at 2 A.M. 😳 #shorts', 'description': "An old school notebook starts writing by itself. On the other side: me, aged ten.\n\nFull film: " + FILM_URL + "\n\"My 10-Year-Old Self Gave Me Homework at 2 A.M.\"\n\n" + CREDIT + "\n\n#shorts #animation #shortfilm #futureme",
            'hi': {'title': 'रात 2 बजे मेरी पुरानी कॉपी ने जवाब लिख दिया 😳 #shorts', 'description': "एक पुरानी स्कूल की कॉपी अपने आप लिखने लगती है। उस पार: मैं, दस साल का।\n\nपूरी फ़िल्म: " + FILM_URL + "\n\n#shorts #animation"},
            'comment': "What is the FIRST thing your 10-year-old self would ask you? 😅 Full film: " + FILM_URL},
 'shortB': {'title': 'My 10-Year-Old Self Asked Me: "Are We Happy?" #shorts', 'description': "He was ten. He asked one question I could not answer. So he gave me homework.\n\nFull film: " + FILM_URL + "\n\"My 10-Year-Old Self Gave Me Homework at 2 A.M.\"\n\n" + CREDIT + "\n\n#shorts #animation #shortfilm #innerchild",
            'hi': {'title': 'मेरे 10 साल वाले "मैं" ने पूछा: "क्या हम खुश हैं?" #shorts', 'description': "वो दस साल का था। उसने एक सवाल पूछा जिसका जवाब मेरे पास नहीं था। तो उसने मुझे होमवर्क दे दिया।\n\nपूरी फ़िल्म: " + FILM_URL + "\n\n#shorts #animation"},
            'comment': "Honest answer: are we happy? And what homework would your 10-year-old self give you? ✏️ Full film: " + FILM_URL} }
def job(d, publish_at, folder, shorts=False):
    return {'title': d['title'], 'description': d['description'], 'tags': TAGS + (['shorts'] if shorts else []), 'category_id': '1', 'publish_at': publish_at, 'made_for_kids': False, 'contains_synthetic_media': False, 'default_language': 'en',
            'after_upload': {'captions': [{'language': 'en', 'name': 'English', 'file': f'transfer/transfer/en.srt'}, {'language': 'hi', 'name': 'हिन्दी', 'file': f'transfer/transfer/hi.srt'}], 'default_language': 'en', 'localizations': {'hi': d['hi']}}}
if __name__ == '__main__':
    import sys
    cuts = json.load(open(f'{H}/shorts.json')) if os.path.exists(f'{H}/shorts.json') else {}
    for name, d, when in (('long', LONG, '2026-12-06T18:00:00+05:30'), ('shortA', SHORTS['shortA'], '2026-12-06T18:20:00+05:30'), ('shortB', SHORTS['shortB'], '2026-12-06T20:30:00+05:30')):
        o = f'{H}/out/pub/{name}'; os.makedirs(o, exist_ok=True); a, b, sh = (0, 1e9, 0) if name == 'long' else (cuts[name]['a'], cuts[name]['b'], cuts[name].get('shift', 0)) if name in cuts else (0, 0, 0)
        for lang in ('en', 'hi'): open(f'{o}/{lang}.srt', 'w').write(srt(lang, a, b, sh))
        json.dump(job(d, when, name, name != 'long'), open(f'{o}/job.json', 'w'), ensure_ascii=False, indent=1); json.dump({'comment': d['comment']}, open(f'{o}/comment.json', 'w'), ensure_ascii=False, indent=1)
        print(name, len(d['title']), 'chars in title;', srt('en', a, b, sh).count('-->'), 'captions')
    print(srt('en')[:900])
