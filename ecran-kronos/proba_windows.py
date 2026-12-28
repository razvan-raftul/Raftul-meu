"""Proba din build, pe Windows: un Kronos simulat pe calculatorul de probă (ecrane desenate aici), iar aplicația e folosită de la tastatură."""
import json, os, socket, struct, subprocess, sys, tempfile, threading, time
import numpy as np

T = json.load(open('litere.json', encoding='utf-8'))


def _forme():
    """Un singur set de litere: cele subțiri, înalte de 7–9 rânduri."""
    F = {}
    for f, c in T.items():
        w, r = f.split(':')
        F.setdefault(c, []).append((int(w), [int(x, 16) for x in r.split(',')]))
    return F


F = _forme()


def scrie(img, x, y, text, cul):
    for c in text:
        if c == ' ':
            x += 5
            continue
        L = F['\x01'] if c in 'Il' and '\x01' in F else F[c]
        w, r = min(L, key=lambda f: abs(len(f[1]) - (9 if c.isupper() or c.isdigit() or c in 'bdfhklt' else 7)))
        jos = y + 9 + (2 if c in 'gpqy' else 0)
        for k, v in enumerate(r):
            for b in range(w):
                if v >> (w - 1 - b) & 1:
                    img[jos - len(r) + k, x + b] = cul
        x += w + 2


def ecran(titlu, randuri, file, deschisa):
    i = np.full((600, 800), 1, np.uint8)
    i[:24] = 2
    scrie(i, 7, 7, titlu, 0)
    for k, t in enumerate(randuri):
        scrie(i, 40, 60 + 30 * k, t, 0)
    for k, t in enumerate(file):
        i[558:598, 10 + k * 130:130 + k * 130] = 4 if k == deschisa else 3
        scrie(i, 20 + k * 130, 572, t, 0)
    return i


class Kronos:
    def __init__(s):
        s.pal = np.zeros((256, 3), np.uint8)
        s.pal[:6] = [(0, 0, 0), (255, 255, 255), (166, 187, 211), (130, 160, 200), (225, 232, 240), (153, 0, 0)]
        s.unu = ecran('PROGRAM P0:Play', ['Bank INT', 'Tempo 120', 'Octave 5'], ['Play', 'Filter', 'KARMA'], 0)
        s.doi = ecran('PROGRAM P7:KARMA', ['GE Setup', 'Random'], ['Play', 'Filter', 'KARMA'], 2)
        s.img, s.log = s.unu.copy(), []
        s.a, s.b = socket.create_server(('127.0.0.1', 7373)), socket.create_server(('127.0.0.1', 7374))
        threading.Thread(target=s.video, daemon=True).start()
        threading.Thread(target=s.comenzi, daemon=True).start()

    def video(s):
        while True:
            c, _ = s.a.accept()
            h = c.recv(9)
            u = c.recv(h[7] + h[8])
            if u != b'kronosparola':
                c.sendall(b'KSCR\1')
                c.close()
                continue
            c.sendall(b'KSCR\0' + struct.pack('<HHBBBB', 800, 600, 0, 8, 1, 0) + s.pal.tobytes())
            v = None
            try:
                while True:
                    i = s.img.copy()
                    if v is None or (i != v).any():
                        c.sendall(struct.pack('<IBHHHH', 9 + 480000, 0, 0, 0, 800, 600) + i.tobytes())
                        v = i
                    time.sleep(.06)
            except OSError:
                pass

    def comenzi(s):
        while True:
            c, _ = s.b.accept()
            threading.Thread(target=s.una, args=(c,), daemon=True).start()

    def una(s, c):
        for l in c.makefile('rb'):
            t = l.decode().strip()
            if t == 'CTRL_PERSIST':
                continue
            s.log.append(t)
            if t.startswith('TOUCH') and 270 <= int(t.split()[1]) <= 390 and int(t.split()[2]) > 556:
                s.img = s.doi.copy()
            elif t == 'BTN 2':
                s.img = s.unu.copy()
            elif t == 'BTN 51':
                i = s.img.copy()
                i[85:105, 30:300] = 1
                scrie(i, 40, 90, 'Tempo 121', 0)
                s.img = i
            c.sendall(b'OK\n')


def main(exe):
    from PIL import ImageGrab
    from pywinauto import Application, Desktop, keyboard
    K = Kronos()
    d = tempfile.mkdtemp()
    ap = os.path.join(d, 'EcranKronos')
    os.makedirs(ap)
    json.dump(dict(adresa='127.0.0.1', nume='', parola=''), open(os.path.join(ap, 'setari.json'), 'w'))
    p = subprocess.Popen([exe, '--fara-actualizare'], env=dict(os.environ, APPDATA=d))
    TT = lambda k, t=.7: (keyboard.send_keys(k, pause=.05), time.sleep(t))
    try:
        app = Application(backend='win32').connect(process=p.pid, timeout=40)
        w = app.window(title='Ecran Kronos')
        w.wait('visible', 40)
        time.sleep(2)
        w.set_focus()
        sb = lambda: ' | '.join(x.window_text() for x in w.descendants(class_name='msctls_statusbar32'))
        TT('kronos{TAB}parola')
        b = next(x for x in w.descendants(class_name='Button') if x.window_text() == 'Leagă')
        b.set_focus()
        TT('{SPACE}', 5)
        l = [x for x in w.descendants(class_name='ListBox') if x.is_visible()][0]
        print('bara:', sb(), '\nlista:', l.item_texts())
        assert l.item_texts()[0] == 'PROGRAM P0:Play' and 'Tempo 120' in l.item_texts(), l.item_texts()
        N = [(c.element_info.control_type, c.element_info.name) for c in Desktop(backend='uia').window(handle=w.wrapper_object().handle).descendants() if c.element_info.control_type in ('List', 'TabItem', 'Edit')]
        print('accesibilitate:', N)
        assert any(t == 'List' and 'Ecranul Kronos' in n for t, n in N), 'lista nu are nume'
        TT('{+}', 2.5); print('plus:', sb()); assert 'Tempo 121' in sb()
        l.set_focus()
        TT('{END}'); TT('{RIGHT}'); TT('{RIGHT}'); print('dreapta:', sb()); assert 'KARMA' in sb()
        TT('{ENTER}', 3); print('atins:', sb(), l.item_texts()[0]); assert sb().startswith('PROGRAM P7:KARMA')
        TT('{F3}', 3); print('F3:', sb()); assert sb().startswith('PROGRAM P0:Play')
        TT('^p', 1.5); TT('{DOWN}{DOWN}{ENTER}', 3); print('Ctrl+P:', sb()); assert sb().startswith('PROGRAM P7:KARMA')
        TT('7', 3.5); TT('{ESC}', 3); print(K.log); assert 'BTN 18' in K.log and 'BTN 8' in K.log
        s = json.load(open(os.path.join(ap, 'setari.json'), encoding='utf-8'))
        assert s['parola'] and 'parola' not in s['parola'], 'parola nu e criptată'
        ImageGrab.grab().save('proba.png')
        assert p.poll() is None and not os.path.exists(os.path.join(ap, 'erori.txt')), open(os.path.join(ap, 'erori.txt'), encoding='utf-8').read()
        w.close(); time.sleep(2)
        assert p.poll() is not None, 'nu s-a închis'
        # a doua pornire: se leagă singură, cu parola păstrată
        p = subprocess.Popen([exe, '--fara-actualizare'], env=dict(os.environ, APPDATA=d))
        w = Application(backend='win32').connect(process=p.pid, timeout=40).window(title='Ecran Kronos')
        w.wait('visible', 40); time.sleep(5)
        l = [x for x in w.descendants(class_name='ListBox') if x.is_visible()][0]
        print('a doua oară:', l.item_texts()[:2]); assert l.item_texts()[0].startswith('PROGRAM')
        print('PROBA OK')
    except BaseException:
        ImageGrab.grab().save('proba.png')
        e = os.path.join(ap, 'erori.txt')
        if os.path.exists(e):
            print(open(e, encoding='utf-8').read())
        raise
    finally:
        p.kill()


if __name__ == '__main__':
    if len(sys.argv) > 1:
        main(os.path.abspath(sys.argv[1]))
    else:
        from ecran import Ecran
        k = Kronos()
        for i in (k.unu, k.doi):
            e = Ecran(i, k.pal)
            print(e.titlu, e.linii())
