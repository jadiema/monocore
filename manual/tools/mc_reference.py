"""Appendix D of the programmer's manual: every function of sdk/mc.h, with every parameter.

The signatures are read from mc.h, so the manual always shows the real ones. The build stops when a
function of mc.h is not described here, or when a parameter is missing, unknown or renamed.
The prose is in French; code and names are in English.
"""
import html, os, re

MC_H = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'sdk', 'mc.h')

def read_signatures(path):
    """{function: (signature, [parameter names])}"""
    src = re.sub(r'//[^\n]*', '', open(path, encoding='utf-8').read())
    src = '\n'.join(ln for ln in src.split('\n') if not ln.startswith('#'))
    sigs = {}
    for m in re.finditer(r'^(?:static inline )?(\w[\w ]*?[ *]+)((?:mc|fix)_\w+)\(([^)]*)\)\s*[;{]', src, re.M):
        ret, name, args = (re.sub(r'\s+', ' ', g).strip() for g in m.groups())
        params = [] if args == 'void' else [a.split()[-1].lstrip('*') for a in args.split(',')]
        sigs[name] = ('%s%s%s(%s)' % (ret, '' if ret.endswith('*') else ' ', name, '' if args == 'void' else args), params)
    return sigs

def esc(s): return html.escape(s, quote=False)
def rich(s): return re.sub(r'`([^`]+)`', lambda m: '<code>%s</code>' % esc(m.group(1)), s)   # `code` in the prose

def reference(h2, box, listing):
    sigs = read_signatures(MC_H)
    done, out = set(), []

    def block(lines, desc, params):
        rows = ''.join('<div><b>%s</b><span>%s</span></div>' % (esc(k), rich(v)) for k, v in params)
        out.append('<div class="fn"><div class="fn-sig">%s</div><p>%s</p>%s</div>'
                   % ('<br>'.join(esc(s) for s in lines), rich(desc), '<div class="fn-par">%s</div>' % rows if rows else ''))

    def F(names, desc, **params):
        """one or several functions of mc.h sharing a description; every parameter must be explained"""
        names = names.split()
        expected = []
        for n in names:
            if n not in sigs: raise SystemExit('mc_reference.py: %s is not in mc.h' % n)
            if n in done: raise SystemExit('mc_reference.py: %s is described twice' % n)
            done.add(n)
            expected += [q for q in sigs[n][1] if q not in expected]
        given = {('...' if k == 'etc' else k): v for k, v in params.items()}
        if set(given) != set(expected):
            raise SystemExit('mc_reference.py: %s: parameters %s expected, %s described' % (names, expected, list(given)))
        block([sigs[n][0] for n in names], desc, [(q, given[q]) for q in expected])

    def M(lines, desc, **params):
        """variable, macro or C library function"""
        block([lines] if isinstance(lines, str) else lines, desc, list(params.items()))

    def H(t): out.append(h2(t))
    def P(t): out.append('<p>%s</p>' % rich(t))

    P("Chaque fonction est donnée telle que <code>mc.h</code> la déclare, puis chacun de ses paramètres est expliqué. "
      "Le premier mot est le type du résultat : `void` veut dire que la fonction ne rend rien.")
    out.append(box('know', 'Conventions', '<ul>' + ''.join('<li>%s</li>' % rich(t) for t in [
        "<b>Plans</b> : `n` va de 0 à 3. <b>Sprites</b> : `n` va de 0 à 511.",
        "<b>Palettes</b> : `pal` va de 0 à 255. La palette `pal` commence à la couleur `pal * 16`.",
        "<b>Priorités</b> : 0 à 3 pour un plan, 0 à 7 pour un sprite. Un plan de priorité `p` vaut `2 * p` face aux sprites (plus 1 pour une tuile `T_PRIO`) ; le plus grand passe devant, et à égalité c'est le sprite.",
        "<b>Volumes</b> : 0 (silence) à 255. <b>Joueurs</b> : 1 à 4.",
        "<b>Dessins</b> (`chr`) : une adresse en ROM (`x_chr`, créée par `build.py`) ou en CHR RAM (`MC_CHR(offset)`). La mémoire de travail ne convient pas : le circuit vidéo ne la lit pas."]) + '</ul>'))

    # ------------------------------------------------------------ system
    H('Système et temps')
    F('mc_init', "Prépare la console : écran éteint, sprites cachés, son coupé, interruptions en marche. À appeler une fois, au début de `main()`.")
    F('mc_frame', "Attend l'image suivante (60 par seconde), puis envoie les sprites, lit les manettes, le clavier et la souris, et fait avancer les mélodies. À appeler une fois par tour de la boucle principale.")
    M('extern volatile uint32_t mc_frames', "Variable : nombre d'images depuis le démarrage.")
    F('mc_cycles mc_micros', "Temps écoulé depuis le démarrage : en cycles du processeur (50 millions par seconde), ou en microsecondes (revient à 0 après 71 minutes). Pour mesurer une durée, faites la différence de deux lectures.")

    H('Interruptions et effets raster')
    P("Le type `mc_handler_t` désigne une fonction sans paramètre ni résultat, `void f(void)`. On donne son nom sans parenthèses. "
      "Elle s'exécute dans une interruption : elle doit être courte, et les variables qu'elle partage avec le programme doivent être `volatile`.")
    F('mc_on_vblank', "Appelle une fonction au début de chaque pause verticale.", fn="la fonction à appeler, ou `NULL` pour arrêter")
    F('mc_on_timer', "Appelle une fonction à intervalle régulier.", timer="numéro du timer, 0 ou 1", hz="nombre d'appels par seconde ; 0 arrête le timer", fn="la fonction à appeler")
    F('mc_irq_off mc_irq_on', "Suspend puis rétablit les interruptions, le temps de modifier des données partagées avec elles. N'appelez pas `mc_frame()` entre les deux : elle attendrait sans fin.")
    F('mc_raster_add', "Pose un effet raster : `fn` est appelée juste avant le dessin de la ligne, et ce qu'elle change (couleur, défilement, registre) s'applique à partir de cette ligne. L'effet reste en place d'une image à l'autre : on le pose une seule fois, avant la boucle principale. Résultat : un nombre positif ou nul, ou −1 si les 64 places (`MC_RASTER_MAX`) sont prises.",
      line="ligne de l'écran, 0 en haut ; en entrelacé, ligne de la trame (0 à 239 pour une image de 480 lignes)", fn="la fonction à appeler ; la même peut servir à plusieurs lignes")
    M('extern volatile int mc_raster_line', "Variable, à lire dans `fn` : la ligne de l'effet en cours.")
    F('mc_raster_clear', "Retire tous les effets raster.")

    # ------------------------------------------------------------ video
    H("L'écran")
    F('mc_video_mode', "Choisit la taille de l'image (320 x 240 si l'on n'appelle pas cette fonction).",
      width="largeur en pixels, de 224 à 384 ; matériel version 5 : jusqu'à 640 si une trame a 270 lignes au plus ; 0 = 320",
      height="hauteur en lignes, de 192 à 288 ; matériel version 5 : de 384 à 512, en entrelacé (chapitre 13) ; 0 = 240")
    F('mc_screen_w mc_screen_h', "Largeur et hauteur de l'image, en pixels (en entrelacé, la hauteur complète).")
    F('mc_interlaced', "1 si le mode entrelacé est actif, sinon 0.")
    F('mc_field', "Parité de la trame en cours : 0 pour les lignes paires de l'image, 1 pour les lignes impaires. Toujours 0 hors du mode entrelacé.")
    F('mc_display', "Allume l'écran, les plans et les sprites. Chaque appel remplace le réglage précédent : ce qui n'est pas cité est éteint.",
      flags="à réunir par `|` : `DISP_ON` (l'image), `DISP_LAYER(n)` (le plan n), `DISP_SPRITES`, `DISP_ROT(r)` (écran tourné de r quarts de tour, 0 à 3)")

    H('Les couleurs')
    P("La console a 4096 couleurs, soit 256 palettes de 16. La couleur 0 de chaque palette n'est jamais dessinée : c'est la transparence.")
    M('MC_RGB(r, g, b)', "Fabrique une couleur (RGB555 : 32 niveaux par composante).", **{'r, g, b': "rouge, vert, bleu, de 0 à 255"})
    F('mc_color', "Change une couleur.", index="numéro de la couleur, 0 à 4095 : palette * 16 + rang dans la palette", rgb555="la nouvelle couleur, donnée par `MC_RGB`")
    F('mc_palette', "Charge une suite de couleurs.", pal="première palette à remplir", colors="tableau de couleurs `uint16_t` ; pour une palette de `build.py` : `(const uint16_t *)x_pal`", count="nombre de couleurs (pas d'octets) : 16 pour une palette, davantage pour continuer sur les suivantes")
    F('mc_palette8', "Charge les 256 couleurs d'une image en 8 bits par pixel.", pal="première palette : les 16 palettes de `pal` à `pal + 15` sont remplies", colors="les 256 couleurs : `x_pal` d'une image `maps8`")
    F('mc_background', "Choisit la couleur de fond, visible là où rien n'est dessiné.", index="numéro de la couleur, 0 à 4095")
    F('mc_fade mc_fade_to', "Fondu : recalcule des couleurs en mêlant les couleurs d'origine à du noir ou du blanc (`mc_fade`), ou à une couleur au choix (`mc_fade_to`). À appeler à chaque image avec un `level` qui change.",
      pal="première palette à écrire", count="nombre de couleurs à écrire", colors="les couleurs d'<b>origine</b> (`x_pal`, ou un tableau `uint16_t`), jamais modifiées",
      level="0 à 256 : 256 = les couleurs d'origine, 0 = entièrement la couleur du fondu", to_white="`true` : vers le blanc ; `false` : vers le noir", target="la couleur du fondu, donnée par `MC_RGB`")

    H('Les plans de tuiles')
    F('mc_layer', "Règle un plan. Elle ne l'allume pas : c'est le rôle de `mc_display`.",
      n="le plan", chr="adresse des dessins des tuiles",
      flags="taille des tuiles, `MC_TILE8` (8 x 8) ou `MC_TILE16` (16 x 16), réunie par `|` au nombre de bits par pixel, `MC_4BPP` (15 couleurs) ou `MC_8BPP` (255 couleurs)",
      map_w="largeur de la carte en tuiles : 32, 64 ou 128", map_h="hauteur de la carte en tuiles : 32, 64 ou 128, avec `map_w * map_h` ≤ 4096", prio="priorité du plan, 0 à 3")
    F('mc_layer_scroll', "Fait défiler un plan. La carte boucle dans les deux sens.", n="le plan", x="abscisse, dans la carte, du pixel affiché en haut à gauche de l'écran", y="son ordonnée")
    F('mc_layer_linescroll', "Autorise un décalage différent pour chaque ligne de l'écran ; l'allumer remet les décalages à zéro.", n="le plan", on="`true` pour allumer, `false` pour éteindre")
    F('mc_linescroll', "Rend la table des décalages : `mc_linescroll(n)[y].dx` et `.dy` sont les décalages horizontal et vertical, en pixels, de la ligne `y` de l'écran. Ils s'ajoutent à `mc_layer_scroll`.", n="le plan")
    M('MC_TILE(tile, pal, flags)', "Fabrique une case de carte.", tile="numéro de la tuile dans les dessins du plan, 0 à 65535", pal="palette de la tuile", flags="0, ou à réunir par `|` : `T_HFLIP` (miroir horizontal), `T_VFLIP` (miroir vertical), `T_PRIO` (priorité + 1)")
    F('mc_tile', "Écrit une case de la carte. Les coordonnées ne sont pas vérifiées : restez dans la carte.", n="le plan", x="colonne, en tuiles, à partir de 0", y="ligne, en tuiles, à partir de 0", entry="la case, donnée par `MC_TILE`")
    F('mc_tilemap_fill', "Remplit toute la carte avec la même case.", n="le plan", entry="la case, donnée par `MC_TILE` (0 : tuile 0, palette 0)")
    F('mc_tilemap_load', "Copie un tableau de cases au début de la carte, rangée par rangée.", n="le plan", entries="tableau de cases", count="nombre de cases, 4096 au plus")
    F('mc_tilemap', "Rend l'adresse de la carte, pour lire ou écrire les cases soi-même : la case (x, y) est `mc_tilemap(n)[y * map_w + x]`.", n="le plan")
    F('mc_map_show mc_map8_show', "Affiche un décor de `project.txt` : `mc_map_show` pour `maps`, `mc_map8_show` pour `maps8`. Règle le plan en tuiles de 16 x 16, choisit la taille de la carte et la remplit ; la priorité et le défilement du plan ne changent pas. Les couleurs se chargent à part, avec `mc_palette` ou `mc_palette8`.",
      n="le plan", chr="les dessins : `x_chr`", map="la carte : `x_map`", w="largeur en tuiles : `x_width`", h="hauteur en tuiles : `x_height`", pal="palette où l'on a chargé les couleurs")
    out.append(listing("""mc_palette(16, (const uint16_t *)level_pal, 16);     // maps = level.png
mc_map_show(1, level_chr, level_map, level_width, level_height, 16);""", numbers=False))

    H('La CHR RAM')
    F('mc_chr_upload', "Copie des dessins dans la CHR RAM, 128 Ko (`MC_CHRRAM_SIZE`) de dessins modifiables.",
      offset="où écrire, en octets depuis le début de la CHR RAM ; la case de sprite numéro k est à `k * 32` en 4 bits par pixel, `k * 64` en 8 bits", src="les dessins à copier", bytes="nombre d'octets : 32 par case de 8 x 8 en 4 bits par pixel, 64 en 8 bits")
    M('MC_CHR(offset)', "Adresse d'un endroit de la CHR RAM, à donner à `mc_layer` ou à `mc_sprite_sheet`.", offset="décalage en octets, le même que pour `mc_chr_upload`")
    M('MC_CHRRAM', "La CHR RAM vue comme un tableau d'octets : `MC_CHRRAM[offset] = 0x11;`.")

    # ------------------------------------------------------------ sprites
    H('Les sprites')
    P("Ces fonctions écrivent dans une copie en mémoire, le tableau `mc_spr` ; `mc_frame()` l'envoie à l'écran. Plusieurs sprites peuvent montrer le même dessin. "
      "Entre deux sprites de même priorité, le plus petit numéro est devant.")
    F('mc_sprite_sheet', "Choisit la planche commune à tous les sprites. Rien n'est copié.", chr="adresse des dessins ; `MC_SHEETS` pour les planches de `project.txt`")
    F('mc_sprite', "Affiche un sprite. Son zoom, ses miroirs et son mode 8 bits ne changent pas.",
      n="numéro du sprite", x="abscisse du coin en haut à gauche, en pixels ; peut être négative", y="ordonnée du coin en haut à gauche",
      cell="numéro du dessin dans la planche : sa première case de 8 x 8. Les cases d'un grand sprite se suivent, rangée par rangée", w="largeur en cases de 8 pixels, 1 à 32", h="hauteur en cases de 8 pixels, 1 à 32", pal="palette", prio="priorité, 0 à 7")
    F('mc_sprite_zoom', "Agrandit ou réduit un sprite ; le coin en haut à gauche ne bouge pas.", n="numéro du sprite", zoomx="échelle horizontale en 1/256 : 256 = taille normale, 512 = double, 128 = moitié", zoomy="échelle verticale, de même")
    F('mc_sprite_flip', "Retourne un sprite.", n="numéro du sprite", h="`true` : miroir horizontal (gauche et droite échangées)", v="`true` : miroir vertical (haut et bas échangés)")
    F('mc_sprite_8bpp', "Passe un sprite en 255 couleurs ; ses cases font alors 64 octets, et `cell` se compte par 64 octets.", n="numéro du sprite", on="`true` : 8 bits par pixel ; `false` : 4 bits")
    F('mc_sprite_hide', "Cache un sprite, et oublie ses miroirs et son mode 8 bits.", n="numéro du sprite")
    F('mc_sprites_hide_all', "Cache les 512 sprites.")
    F('mc_sprites_used', "Limite le nombre de sprites envoyés et affichés, pour gagner du temps.", count="nombre de sprites, 0 à 512 (512 au départ) : avec 48, seuls les sprites 0 à 47 existent")
    M('MC_CELL(chr)', "Numéro de la première case d'une planche de `project.txt`, à donner comme `cell` quand la planche est `MC_SHEETS`.", chr="les dessins de la planche : `x_chr`")

    H('Le texte')
    F('mc_text_layer', "Prépare un plan pour le texte (tuiles de 8 x 8, carte de 64 x 64), l'efface, charge les couleurs de la police dans la palette 0 et allume le plan.", n="le plan", prio="priorité du plan, 0 à 3 ; 3 pour passer devant")
    F('mc_text', "Écrit un texte. `\\n` passe à la ligne, en revenant à la colonne 0.", n="le plan de texte", col="colonne de départ, à partir de 0 (une colonne = 8 pixels)", row="ligne de départ, à partir de 0", s="le texte, accents français compris", pal="palette du texte ; sa couleur 1 est celle des lettres. Seule la palette 0 est remplie d'avance")
    F('mc_text_len', "Nombre de cases qu'occupe un texte ; `strlen` compterait deux pour une lettre accentuée. Pour centrer sur 40 colonnes : `(40 - mc_text_len(s)) / 2`.", s="le texte")
    F('mc_text_clear', "Efface tout le texte d'un plan.", n="le plan de texte")

    # ------------------------------------------------------------ sound
    H('Les sons enregistrés')
    F('mc_pcm_play', "Joue un son sur une voix, depuis le début ; un son déjà en cours sur cette voix est coupé.",
      voice="la voix, 0 à 7", data="les échantillons, obligatoirement en ROM : `x_data`", samples="longueur en échantillons (pas en octets) : `x_count`",
      format="`PCM_S8` (8 bits signés, le format des `sounds` de `project.txt`), `PCM_S16` (16 bits signés) ou `PCM_ADPCM` (4 bits, format OKI)",
      rate_hz="fréquence d'échantillonnage en hertz : `x_rate` ; une autre valeur change la hauteur du son",
      loop_start="échantillon où reprendre à la fin du son, 0 pour tout répéter ; `PCM_NOLOOP` = jouer une fois. Sans effet en ADPCM", vol_l="volume à gauche", vol_r="volume à droite")
    out.append(listing("""mc_pcm_play(0, boom_data, boom_count, PCM_S8, boom_rate, PCM_NOLOOP, 200, 200);   // boom.wav""", numbers=False))
    F('mc_pcm_stop', "Arrête une voix.", voice="la voix, 0 à 7")
    F('mc_pcm_pos', "Position de lecture d'une voix, en échantillons.", voice="la voix, 0 à 7")

    H('Les notes et les mélodies')
    F('mc_psg', "Joue une note sur un canal ; elle dure jusqu'à ce qu'on mette ses volumes à 0.",
      ch="le canal, 0 à 7", wave="forme de l'onde : `PSG_SQUARE` (carré), `PSG_TRIANGLE`, `PSG_SAW` (dent de scie) ou `PSG_NOISE` (bruit)", freq_hz="fréquence en hertz, 440 pour le LA ; pour le bruit, plus elle est haute, plus il est aigu",
      duty="rapport cyclique, pour le carré seulement, 0 à 255 : 128 = moitié haute, moitié basse ; 64 ou 32 = son plus nasillard ; 0 vaut 128", vol_l="volume à gauche", vol_r="volume à droite")
    F('mc_psg_freq16', "Change la fréquence d'un canal sans toucher au reste, plus finement : vibrato, glissando.", ch="le canal, 0 à 7", freq_1_16hz="fréquence en seizièmes de hertz : `440 * 16` pour le LA")
    F('mc_psg_volume', "Change les volumes d'un canal ; 0, 0 le fait taire.", ch="le canal, 0 à 7", vol_l="volume à gauche", vol_r="volume à droite")
    F('mc_master_volume', "Règle le volume général de tous les sons.", vol="0 à 255 (255 au départ)")
    F('mc_tune', "Joue une mélodie en boucle ; `mc_frame()` la fait avancer. Le texte doit rester en mémoire tant qu'elle joue.",
      ch="le canal, 0 à 7", notes="les notes, écrites comme pour `play` d'`easy` (chapitre 7) : `\"C D E - . C5 F#\"` ; <b>mais sans bémols</b> : écrivez `A#` et non `Bb`", frames_per_beat="nombre d'images par temps : 15 = quatre temps par seconde", volume="volume")
    F('mc_tune_wave', "Choisit le son des mélodies d'un canal (carré au départ).", ch="le canal, 0 à 7", wave="forme de l'onde, comme pour `mc_psg`", duty="rapport cyclique, comme pour `mc_psg`")
    F('mc_tune_stop', "Arrête la mélodie d'un canal.", ch="le canal, 0 à 7")

    # ------------------------------------------------------------ inputs
    H('Les manettes')
    F('mc_pad mc_pad_pressed mc_pad_released', "Boutons tenus, boutons qui viennent d'être enfoncés, boutons qui viennent d'être relâchés. Le résultat réunit tous les boutons ; on en teste un avec `&` : `if (mc_pad(1) & IN_LEFT)`. Les boutons sont `IN_UP`, `IN_DOWN`, `IN_LEFT`, `IN_RIGHT`, `IN_B(1)` à `IN_B(6)`, `IN_START` et `IN_COIN`.", player="le joueur, 1 à 4")
    F('mc_stick_x mc_stick_y', "Position d'un stick analogique, de −127 à +127, 0 au repos. X est positif vers la droite, Y vers le bas.", player="le joueur, 1 à 4", stick="0 = stick gauche, 1 = stick droit")
    F('mc_paddle', "Position du paddle, de 0 à 255.", player="le joueur, 1 à 4")
    F('mc_spinner mc_spinner_delta', "Position du spinner, de 0 à 65535 (elle boucle), et son déplacement depuis l'image précédente, négatif ou positif.", player="le joueur, 1 à 4")
    F('mc_sys', "Boutons de la borne : bit 0 service, bit 1 test, bit 2 tilt.")
    F('mc_dip', "Les 32 DIP switches, un par bit.")
    F('mc_hw_version', "Version du matériel : 2 et plus pour les joueurs 3 et 4, l'analogique et le clavier ; 3 la souris ; 4 le MIDI ; 5 la haute résolution. Sur une version trop ancienne, les fonctions de lecture rendent 0 ou `false` (−1 pour les événements).")

    H('Le clavier')
    F('mc_key mc_key_pressed mc_key_released', "Vrai si la touche est tenue, vient d'être enfoncée, ou vient d'être relâchée.", key="la touche : `KEY_A`, `KEY_SPACE`… (liste dans `monocore.h`). Le nom est celui d'un clavier QWERTY : la touche A d'un AZERTY est `KEY_Q`")
    F('mc_key_event', "Rend le plus ancien événement du clavier et le retire de la file (16 au plus), ou −1 s'il n'y en a pas. `e & 0x200` : la touche a été enfoncée, sinon relâchée ; `e & 0x1FF` : la touche, `KEY_xxx`.")

    H('La souris')
    P("Le pointeur n'est pas dessiné : affichez un sprite à sa position. Les valeurs sont relevées par `mc_frame()`.")
    F('mc_mouse_present', "Vrai dès que la souris a envoyé quelque chose.")
    F('mc_mouse_x mc_mouse_y', "Position du pointeur en pixels, toujours dans l'écran.")
    F('mc_mouse_dx mc_mouse_dy', "Déplacement brut depuis l'image précédente, en pas de souris : positif vers la droite et vers le bas.")
    F('mc_mouse_buttons mc_mouse_pressed mc_mouse_released', "Boutons tenus, qui viennent d'être enfoncés, qui viennent d'être relâchés, à tester avec `&` : `MOUSE_LEFT`, `MOUSE_RIGHT`, `MOUSE_MIDDLE`.")
    F('mc_mouse_wheel', "Crans de molette depuis l'image précédente, positifs vers l'avant.")
    F('mc_mouse_set', "Place le pointeur.", x="abscisse, en pixels", y="ordonnée, en pixels")
    F('mc_mouse_speed', "Règle la vitesse du pointeur : `num / den` pixels par pas de souris (1 / 1 au départ).", num="numérateur", den="dénominateur : `mc_mouse_speed(1, 2)` ralentit de moitié")

    H('Le clavier MIDI')
    F('mc_midi_event', "Rend le message MIDI suivant, ou −1 s'il n'y en a pas. À appeler en boucle à chaque image, jusqu'à −1.")
    M(['MIDI_STATUS(e)', 'MIDI_CHANNEL(e)', 'MIDI_DATA1(e)', 'MIDI_DATA2(e)'], "Découpent un message : son type (`MIDI_NOTE_ON`, `MIDI_NOTE_OFF`, `MIDI_CC`, `MIDI_PITCH`…), son canal (0 à 15), la note ou le numéro du contrôleur (60 = DO du milieu), et la vélocité ou la valeur (0 à 127).", e="le message rendu par `mc_midi_event`")

    # ------------------------------------------------------------ memory, maths
    H('La mémoire')
    M(['void *malloc(size_t n)', 'void *calloc(size_t count, size_t n)', 'void *realloc(void *p, size_t n)', 'void free(void *p)'],
      "Réservent de la mémoire dans le tas, la réservent remplie de zéros, changent la taille d'un bloc, le rendent. Avec `#include <stdlib.h>`.", n="taille en octets (pour `calloc`, celle d'un élément)", count="nombre d'éléments", p="un bloc déjà réservé")
    F('mc_heap_free', "Nombre d'octets encore libres dans le tas.")
    F('mc_copy', "Copie par DMA, bien plus rapide qu'une boucle.", dst="adresse de destination", src="adresse de la source", n="nombre d'octets ; la copie est plus rapide si `dst` et `src` sont des multiples de 4")
    F('mc_fill', "Remplit une zone par DMA.", dst="adresse de la zone, multiple de 4", pattern="valeur de 32 bits à répéter ; 0 pour effacer", n="nombre d'octets, multiple de 4")
    M('MC_NVRAM', "Les 32 Ko (`MC_NVRAM_SIZE`) de mémoire sauvegardée, vus comme un tableau d'octets : `MC_NVRAM[0] = level;`. Sur la MiSTer, la copie sur la carte SD se fait à l'ouverture de l'OSD.")

    H('Les calculs')
    P("Le type `fix16` est un nombre à virgule fixe : un entier de 32 bits qui vaut 65536 fois le nombre voulu, de −32768 à +32767. L'addition et la soustraction s'écrivent normalement.")
    M('FIX(x)', "Transforme une constante en `fix16` : `FIX(1.5)`.", x="un nombre, de préférence constant : le calcul en virgule flottante est alors fait par le compilateur")
    M('FIX_INT(f)', "Partie entière d'un `fix16`, arrondie vers le bas.", f="un `fix16`")
    F('fix_mul', "Produit a x b.", a="premier facteur", b="second facteur")
    F('fix_div', "Quotient a / b ; 0 si `b` vaut 0.", a="le dividende", b="le diviseur")
    F('mc_sin mc_cos', "Sinus et cosinus, de −65536 à +65536 (−1 à +1 en `fix16`). Pour une oscillation de 20 pixels : `mc_sin(a) * 20 >> 16`.", angle="angle, 1024 pour un tour complet (256 = 90°) ; toute valeur convient, même négative")
    F('mc_atan2', "Angle d'une direction, de 0 à 1023 : 0 à droite, 256 vers le bas, 512 à gauche, 768 vers le haut. Pour viser : `mc_atan2(ty - y, tx - x)`, puis avancer de `mc_cos(a)` et `mc_sin(a)`.", y="écart vertical, positif vers le bas ; attention, il vient en premier", x="écart horizontal, positif vers la droite")
    F('mc_isqrt', "Racine carrée, arrondie à l'entier inférieur.", v="un entier positif ou nul")
    F('mc_rand', "Nombre au hasard sur 32 bits. Pour un nombre de 0 à 9 : `mc_rand() % 10`.")
    F('mc_srand', "Fixe le point de départ du hasard : la même valeur redonne la même suite. `mc_init()` en choisit un d'après l'horloge.", seed="le point de départ")

    H('La mise au point')
    F('mc_debug', "Écrit un message sur la console de debug du simulateur, 159 caractères au plus. Sans effet sur la MiSTer. `printf` et `puts` (`<stdio.h>`) écrivent au même endroit.", fmt="le texte, avec `%d`, `%u`, `%x`, `%s`, `%c`, `%p` à la place des valeurs", etc="les valeurs, dans l'ordre")
    F('mc_debug_putc', "Écrit un seul caractère.", c="le caractère")

    missing = sorted(set(sigs) - done)
    if missing: raise SystemExit('mc_reference.py: functions of mc.h without a description: ' + ', '.join(missing))
    return '\n'.join(out)
