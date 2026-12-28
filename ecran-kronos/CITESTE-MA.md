# Ecran Kronos

Ecranul unui Korg Kronos pe laptop, ca text pentru NVDA, cu atingeri și butoane de la tastatură.

Are nevoie de programul mic KronosScreenRemoteDaemon, versiunea 3.0.2 sau mai nouă, instalat în Kronos, și de cablu de rețea.
Pe Kronos, în Global, Basic, câmpul Text Anti-aliasing trebuie să fie pe Off.

Stare: probat numai pe un Kronos simulat, cu ecrane din manualul Korg. Încă neprobat pe un Kronos adevărat.

Fișiere:
- main.py: fereastra și tastele
- legatura.py: legătura prin rețea, scrisă după documentația api.md a programului din Kronos
- citire.py: recunoaște literele după pixeli
- ecran.py: așază textele pe rânduri, găsește filele, bifele și butoanele
- litere.json, banca.json, butoane.json: formele literelor și ale butoanelor
