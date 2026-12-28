"""Actualizarea automată, din publicarea „ecran-kronos” de pe GitHub (Raftul Meu)."""
import os, subprocess, sys, tempfile, threading, urllib.request
import wx
from citire import AICI

URL = 'https://github.com/razvan-raftul/Raftul-meu/releases/download/ecran-kronos/'
NUME = 'EcranKronos-Setup.exe'


def versiune():
    try:
        return open(os.path.join(AICI, 'versiune.txt'), encoding='utf-8').read().strip()
    except OSError:
        return '0.0.0'


def _nr(v):
    try:
        return tuple(int(x) for x in v.strip().split('.'))
    except ValueError:
        return (0,)


def porneste(cadru, inchide):
    """La pornire: dacă e o versiune nouă, o descarcă și o instalează. NVDA spune doar procentul."""
    if not getattr(sys, 'frozen', False) or '--fara-actualizare' in sys.argv or '--actualizat' in sys.argv:
        return

    def cauta():
        try:
            v = urllib.request.urlopen(URL + 'version.txt', timeout=8).read().decode('utf-8', 'replace')
        except Exception:
            return
        if _nr(v) > _nr(versiune()):
            wx.CallAfter(descarca)

    def descarca():
        d = wx.Dialog(cadru, title='Actualizare', style=wx.CAPTION)
        g = wx.Gauge(d, range=100, size=(360, 22))
        b = wx.BoxSizer(wx.VERTICAL)
        b.Add(g, 0, wx.ALL, 16)
        d.SetSizerAndFit(b)
        d.Bind(wx.EVT_CLOSE, lambda e: None)

        def pas(p):
            if g and p > g.GetValue():
                g.SetValue(p)

        def gata(cale):
            d.EndModal(wx.ID_OK)
            if cale:
                subprocess.Popen([cale, '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/AUTOUPDATE'])
                inchide()

        def run():
            cale = os.path.join(tempfile.gettempdir(), NUME)
            try:
                r = urllib.request.urlopen(URL + NUME, timeout=30)
                tot, n, ultim = int(r.headers.get('Content-Length') or 0), 0, -1
                with open(cale + '.part', 'wb') as f:
                    while x := r.read(128 * 1024):
                        f.write(x)
                        n += len(x)
                        p = n * 100 // tot if tot else 0
                        if p != ultim:
                            ultim = p
                            wx.CallAfter(pas, p)
                if tot and n != tot or n < 1000000:
                    raise OSError
                os.replace(cale + '.part', cale)
            except Exception:
                cale = None
            wx.CallAfter(gata, cale)
        threading.Thread(target=run, daemon=True).start()
        d.ShowModal()
        d.Destroy()
    threading.Thread(target=cauta, daemon=True).start()
