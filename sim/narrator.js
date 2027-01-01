// MONOCORE-1 narrator: comments on the program while the debugger (sim/debug.js) runs it step by step.
// notes() tells more about the instruction to come than MonocoreDebugger.explain(): what its name means, what it
// is for in the program (parameter of a function, loop, stack, hardware register…), its values in binary.
// before() / after() around a step make one entry of the journal. Only reads the machine, never changes it.
// No page code here: works in the browser (window.MonocoreNarrator) and in Node (module.exports).
(function (root) {
  'use strict';
  const D = root.MonocoreDebugger || require('./debug.js');
  const REG = D.REG, hex = D.hex;
  const num = (v) => (Math.abs(v) < 1000000 ? String(v).replace('-', '−') : hex(v, 8));

  // ---------------------------------------------------------------- texts: [French, English]
  const LESSON = {      // by name of instruction, as written by disassemble()
    li: ['li = « load immediate » : met un nombre dans un registre. Le processeur n\'a pas de li : c\'est en fait addi, zero + le nombre.', 'li = “load immediate”: puts a number in a register. The processor has no li: it is really addi, zero + the number.'],
    mv: ['mv = « move » : copie un registre dans un autre, l\'original ne change pas. C\'est en fait addi avec 0.', 'mv = “move”: copies a register into another, the original does not change. It is really addi with 0.'],
    addi: ['addi = « add immediate » : ajoute un nombre écrit dans l\'instruction elle-même, de −2048 à 2047. Il n\'y a pas de subi : on ajoute un nombre négatif.', 'addi = “add immediate”: adds a number written in the instruction itself, from −2048 to 2047. There is no subi: a negative number is added.'],
    add: ['add : additionne deux registres. Le registre d\'arrivée est toujours écrit en premier.', 'add: adds two registers. The destination register is always written first.'],
    sub: ['sub = « subtract » : le deuxième registre moins le troisième.', 'sub = “subtract”: the second register minus the third.'],
    neg: ['neg = « negate » : change le signe. C\'est en fait sub, zero − le registre.', 'neg = “negate”: changes the sign. It is really sub, zero − the register.'],
    lui: ['lui = « load upper immediate » : remplit le haut d\'un registre. Une instruction fait 32 bits : elle ne peut pas contenir un nombre de 32 bits, il en faut deux.', 'lui = “load upper immediate”: fills the top of a register. An instruction is 32 bits long: it cannot hold a 32-bit number, two are needed.'],
    auipc: ['auipc = « add upper immediate to pc » : calcule une adresse à partir de l\'endroit où l\'on est. Un la ou un call de ton source devient auipc + une deuxième instruction.', 'auipc = “add upper immediate to pc”: computes an address from where we are. A la or a call in your source becomes auipc + a second instruction.'],
    j: ['j = « jump » : saute toujours, sans condition. Seul pc change.', 'j = “jump”: always jumps, with no condition. Only pc changes.'],
    jal: ['jal = « jump and link » : saute, et note dans un registre où revenir. C\'est l\'appel d\'une fonction.', 'jal = “jump and link”: jumps, and notes in a register where to come back. This is a function call.'],
    jalr: ['jalr = « jump and link register » : saute à l\'adresse contenue dans un registre, et note où revenir. C\'est la deuxième moitié de call.', 'jalr = “jump and link register”: jumps to the address held in a register, and notes where to come back. This is the second half of call.'],
    jr: ['jr = « jump register » : saute à l\'adresse contenue dans un registre, sans noter de retour.', 'jr = “jump register”: jumps to the address held in a register, without noting a way back.'],
    ret: ['ret = « return » : saute à l\'adresse gardée dans ra. Le processeur ne se souvient de rien d\'autre : si ra a été perdu, le programme se perd aussi.', 'ret = “return”: jumps to the address kept in ra. The processor remembers nothing else: if ra was lost, so is the program.'],
    beq: ['beq = « branch if equal » : saute si les deux registres sont égaux.', 'beq = “branch if equal”: jumps if the two registers are equal.'],
    bne: ['bne = « branch if not equal » : saute si les deux registres sont différents.', 'bne = “branch if not equal”: jumps if the two registers differ.'],
    blt: ['blt = « branch if less than » : saute si le premier est plus petit que le second. bgt est le même, registres échangés.', 'blt = “branch if less than”: jumps if the first is smaller than the second. bgt is the same, with the registers swapped.'],
    bge: ['bge = « branch if greater or equal » : saute si le premier est plus grand ou égal. Le ble de ton source devient un bge, registres échangés.', 'bge = “branch if greater or equal”: jumps if the first is greater or equal. A ble in your source becomes a bge, with the registers swapped.'],
    bltu: ['bltu : comme blt, mais « unsigned » : les nombres sont vus sans signe, de 0 à 4 294 967 295.', 'bltu: like blt, but “unsigned”: the numbers are seen without a sign, from 0 to 4,294,967,295.'],
    bgeu: ['bgeu : comme bge, mais « unsigned » : les nombres sont vus sans signe, de 0 à 4 294 967 295.', 'bgeu: like bge, but “unsigned”: the numbers are seen without a sign, from 0 to 4,294,967,295.'],
    beqz: ['beqz = « branch if equal to zero » : saute si le registre vaut 0. C\'est beq avec zero.', 'beqz = “branch if equal to zero”: jumps if the register is 0. It is beq with zero.'],
    bnez: ['bnez = « branch if not equal to zero » : saute si le registre ne vaut pas 0. C\'est bne avec zero.', 'bnez = “branch if not equal to zero”: jumps if the register is not 0. It is bne with zero.'],
    bltz: ['bltz = « branch if less than zero » : saute si le registre est négatif.', 'bltz = “branch if less than zero”: jumps if the register is negative.'],
    bgez: ['bgez = « branch if greater or equal to zero » : saute si le registre vaut 0 ou plus.', 'bgez = “branch if greater or equal to zero”: jumps if the register is 0 or more.'],
    bgtz: ['bgtz = « branch if greater than zero » : saute si le registre est plus grand que 0.', 'bgtz = “branch if greater than zero”: jumps if the register is greater than 0.'],
    blez: ['blez = « branch if less or equal to zero » : saute si le registre vaut 0 ou moins.', 'blez = “branch if less or equal to zero”: jumps if the register is 0 or less.'],
    lw: ['lw = « load word » : lit 4 octets en mémoire. L\'adresse est le registre entre parenthèses + le nombre devant.', 'lw = “load word”: reads 4 bytes from memory. The address is the register in brackets + the number in front.'],
    lh: ['lh = « load half » : lit 2 octets, avec leur signe (de −32768 à 32767).', 'lh = “load half”: reads 2 bytes, with their sign (from −32768 to 32767).'],
    lhu: ['lhu = « load half unsigned » : lit 2 octets, sans signe (de 0 à 65535).', 'lhu = “load half unsigned”: reads 2 bytes, without a sign (from 0 to 65535).'],
    lb: ['lb = « load byte » : lit 1 octet, avec son signe (de −128 à 127).', 'lb = “load byte”: reads 1 byte, with its sign (from −128 to 127).'],
    lbu: ['lbu = « load byte unsigned » : lit 1 octet, sans signe (de 0 à 255), par exemple un caractère.', 'lbu = “load byte unsigned”: reads 1 byte, without a sign (from 0 to 255), a character for instance.'],
    sw: ['sw = « store word » : range 4 octets en mémoire. Attention au sens : ici, le premier registre est celui que l\'on écrit.', 'sw = “store word”: stores 4 bytes in memory. Mind the direction: here the first register is the one being written.'],
    sh: ['sh = « store half » : range les 2 octets du bas du registre en mémoire.', 'sh = “store half”: stores the 2 lower bytes of the register in memory.'],
    sb: ['sb = « store byte » : range l\'octet du bas du registre en mémoire.', 'sb = “store byte”: stores the lowest byte of the register in memory.'],
    slli: ['slli = « shift left logical » : décale les bits vers la gauche. Chaque cran multiplie par 2.', 'slli = “shift left logical”: moves the bits to the left. Each place multiplies by 2.'],
    srli: ['srli = « shift right logical » : décale les bits vers la droite, des 0 entrent à gauche. Pour un nombre sans signe, chaque cran divise par 2.', 'srli = “shift right logical”: moves the bits to the right, zeros come in on the left. For a number without a sign, each place divides by 2.'],
    srai: ['srai = « shift right arithmetic » : décale vers la droite en gardant le signe. Chaque cran divise par 2, arrondi vers le bas.', 'srai = “shift right arithmetic”: moves to the right and keeps the sign. Each place divides by 2, rounded down.'],
    andi: ['andi : ET bit à bit. Un bit du résultat vaut 1 si les deux bits valent 1 : on s\'en sert pour ne garder que certains bits.', 'andi: bitwise AND. A bit of the result is 1 if both bits are 1: used to keep only some bits.'],
    ori: ['ori : OU bit à bit. Un bit du résultat vaut 1 si l\'un des deux vaut 1 : on s\'en sert pour allumer des bits.', 'ori: bitwise OR. A bit of the result is 1 if either is 1: used to turn bits on.'],
    xori: ['xori : OU exclusif. Un bit du résultat vaut 1 si les deux bits sont différents : on s\'en sert pour inverser des bits.', 'xori: exclusive OR. A bit of the result is 1 if the two bits differ: used to flip bits.'],
    not: ['not : inverse les 32 bits. C\'est en fait xori avec −1.', 'not: flips all 32 bits. It is really xori with −1.'],
    slt: ['slt = « set if less than » : range la réponse d\'une comparaison, 1 pour vrai et 0 pour faux, sans sauter.', 'slt = “set if less than”: stores the answer of a comparison, 1 for true and 0 for false, without jumping.'],
    seqz: ['seqz = « set if equal to zero » : 1 si le registre vaut 0, sinon 0. C\'est le ! du C.', 'seqz = “set if equal to zero”: 1 if the register is 0, otherwise 0. It is the ! of C.'],
    snez: ['snez = « set if not equal to zero » : 1 si le registre ne vaut pas 0, sinon 0.', 'snez = “set if not equal to zero”: 1 if the register is not 0, otherwise 0.'],
    mul: ['mul = « multiply » : multiplie deux registres et garde les 32 bits du bas.', 'mul = “multiply”: multiplies two registers and keeps the lower 32 bits.'],
    mulh: ['mulh : la moitié haute d\'une multiplication, les bits que mul ne garde pas. Le compilateur s\'en sert souvent pour diviser par un nombre fixe.', 'mulh: the upper half of a multiplication, the bits mul does not keep. The compiler often uses it to divide by a fixed number.'],
    div: ['div = « divide » : division entière, la partie après la virgule est perdue. C\'est une instruction lente : pour 2, 4, 8…, un décalage est plus rapide.', 'div = “divide”: whole division, the part after the point is lost. It is a slow instruction: for 2, 4, 8…, a shift is faster.'],
    rem: ['rem = « remainder » : le reste de la division, le % du C.', 'rem = “remainder”: the remainder of the division, the % of C.'],
    csr: ['Les registres système règlent le processeur lui-même : interruptions, compteurs. On ne les lit et on ne les écrit qu\'avec les instructions csr.', 'The system registers set up the processor itself: interrupts, counters. They are only read and written by the csr instructions.'],
    ecall: ['ecall : appelle volontairement le gestionnaire d\'exceptions.', 'ecall: calls the exception handler on purpose.'],
    ebreak: ['ebreak : un arrêt volontaire, prévu pour les débogueurs.', 'ebreak: a stop on purpose, meant for debuggers.'],
    mret: ['mret = « machine return » : fin d\'une interruption, le programme reprend là où il avait été coupé.', 'mret = “machine return”: end of an interrupt, the program goes on where it was cut.'],
    wfi: ['wfi = « wait for interrupt » : le processeur se repose au lieu de tourner en rond.', 'wfi = “wait for interrupt”: the processor rests instead of going round in circles.'],
    nop: ['nop = « no operation » : prend du temps, et c\'est tout.', 'nop = “no operation”: takes time, and that is all.'],
    fence: ['fence : met de l\'ordre dans les accès à la mémoire, utile sur les gros processeurs.', 'fence: keeps memory accesses in order, useful on big processors.'],
  };
  const SAME = { and: 'andi', or: 'ori', xor: 'xori', sll: 'slli', srl: 'srli', sra: 'srai', slti: 'slt', sltu: 'slt', sltiu: 'slt', sltz: 'slt', sgtz: 'slt',
    mulhu: 'mulh', mulhsu: 'mulh', divu: 'div', remu: 'rem', csrr: 'csr', csrw: 'csr', csrs: 'csr', csrc: 'csr', csrwi: 'csr', csrsi: 'csr', csrci: 'csr',
    csrrw: 'csr', csrrs: 'csr', csrrc: 'csr', csrrwi: 'csr', csrrsi: 'csr', csrrci: 'csr' };

  // Functions of sdk/easy.h. params: [French, English, kind]; kind: s text, b button, f frequency in hertz.
  // result: what a0 holds after the call, for 0 and for the other values.
  const P = { n: ['numéro du sprite', 'number of the sprite'], x: ['x', 'x'], y: ['y', 'y'], col: ['colonne', 'column'], row: ['ligne', 'row'], text: ['texte', 'text', 's'],
    ink: ['encre', 'ink'], player: ['joueur', 'player'], button: ['bouton', 'button', 'b'], picture: ['image', 'picture'], channel: ['canal', 'channel'], volume: ['volume', 'volume'],
    layer: ['plan', 'layer'], palette: ['palette', 'palette'], r: ['rouge', 'red'], g: ['vert', 'green'], b: ['bleu', 'blue'] };
  const EASY = {
    init: [[], 'prépare la console : écran, texte, sprites, palettes et son. À appeler une fois, au début', 'sets the console up: screen, text, sprites, palettes and sound. To be called once, at the start'],
    wait_frame: [[], 'attend l\'image suivante. C\'est elle qui donne le rythme du jeu : 60 fois par seconde', 'waits for the next frame. This sets the pace of the game: 60 times per second'],
    random: [[['n', 'n']], 'tire un nombre au hasard, de 0 à n − 1', 'draws a random number, from 0 to n − 1', ['le nombre tiré', 'the number drawn']],
    background: [[P.r, P.g, P.b], 'change la couleur du fond de l\'écran', 'changes the background colour of the screen'],
    ink: [[['encre', 'ink'], P.r, P.g, P.b], 'change la couleur d\'une encre du texte', 'changes the colour of a text ink'],
    load_palette: [[P.palette, ['adresse des couleurs', 'address of the colours']], 'charge une palette de couleurs', 'loads a colour palette'],
    cls: [[], 'efface tout le texte', 'clears all the text'],
    print: [[P.col, P.row, P.text], 'écrit un texte à l\'écran', 'writes a text on the screen'],
    print_ink: [[P.col, P.row, P.text, P.ink], 'écrit un texte à l\'écran, dans la couleur choisie', 'writes a text on the screen, in the chosen colour'],
    print_num: [[P.col, P.row, ['nombre', 'number'], ['chiffres', 'digits'], P.ink], 'écrit un nombre à l\'écran', 'writes a number on the screen'],
    held: [[P.player, P.button], 'regarde si un bouton est enfoncé', 'looks whether a button is down', ['le bouton n\'est pas enfoncé', 'the button is not down', 'le bouton est enfoncé', 'the button is down']],
    pressed: [[P.player, P.button], 'regarde si un bouton vient juste d\'être enfoncé', 'looks whether a button has just gone down', ['le bouton ne vient pas d\'être enfoncé', 'the button has not just gone down', 'le bouton vient d\'être enfoncé', 'the button has just gone down']],
    sprite: [[P.n, P.x, P.y, P.picture], 'affiche un sprite à cette place', 'shows a sprite at this place'],
    hide_sprite: [[P.n], 'cache un sprite', 'hides a sprite'],
    flip_sprite: [[P.n, ['miroir horizontal', 'horizontal mirror'], ['miroir vertical', 'vertical mirror']], 'retourne un sprite', 'flips a sprite'],
    scale_sprite: [[P.n, ['taille en %', 'size in %']], 'change la taille d\'un sprite (100 = normale)', 'changes the size of a sprite (100 = normal)'],
    sprite_palette: [[P.n, P.palette], 'change les couleurs d\'un sprite', 'changes the colours of a sprite'],
    collide: [[['premier sprite', 'first sprite'], ['second sprite', 'second sprite']], 'regarde si deux sprites se touchent', 'looks whether two sprites touch', ['les deux sprites ne se touchent pas', 'the two sprites do not touch', 'les deux sprites se touchent', 'the two sprites touch']],
    load_layer: [[P.layer, ['adresse du décor', 'address of the map']], 'affiche un décor sur un plan', 'shows a map on a layer'],
    scroll_layer: [[P.layer, P.x, P.y], 'fait défiler un décor', 'scrolls a map'],
    hide_layer: [[P.layer], 'cache un plan', 'hides a layer'],
    tone: [[P.channel, ['fréquence', 'frequency', 'f'], P.volume], 'joue une note, jusqu\'à un appel à quiet', 'plays a note, until a call to quiet'],
    noise: [[P.channel, P.volume], 'joue un bruit (explosion, percussion)', 'plays a noise (explosion, drum)'],
    quiet: [[P.channel], 'coupe le son d\'un canal', 'silences a channel'],
    play: [[P.channel, ['notes', 'notes', 's'], ['images par temps', 'frames per beat'], P.volume], 'joue un air en boucle', 'plays a tune in a loop'],
    stop: [[P.channel], 'arrête l\'air joué', 'stops the tune'],
    play_sample: [[['voix', 'voice'], ['adresse du son', 'address of the sound'], P.volume], 'joue un son enregistré', 'plays a recorded sound'],
    easy_show_regs: [[P.row], 'affiche les registres à l\'écran', 'shows the registers on the screen'],
  };
  const BUTTONS = [['haut', 'up'], ['bas', 'down'], ['gauche', 'left'], ['droite', 'right'], ['B1', 'B1'], ['B2', 'B2'], ['B3', 'B3'], ['B4', 'B4'], ['B5', 'B5'], ['B6', 'B6'], ['start', 'start'], ['pièce', 'coin']];
  const NOTES = [['do', 'C'], ['do dièse', 'C sharp'], ['ré', 'D'], ['ré dièse', 'D sharp'], ['mi', 'E'], ['fa', 'F'], ['fa dièse', 'F sharp'], ['sol', 'G'], ['sol dièse', 'G sharp'], ['la', 'A'], ['la dièse', 'A sharp'], ['si', 'B']];

  // Hardware registers (names of sdk/monocore.h, without "(n)")
  const HARDWARE = {
    DISP_CTRL: ['allume l\'écran, les plans et les sprites, un bit pour chacun', 'turns on the screen, the layers and the sprites, one bit each'],
    SCREEN_W: ['largeur de l\'écran en pixels', 'width of the screen in pixels'], SCREEN_H: ['hauteur de l\'écran en pixels', 'height of the screen in pixels'],
    BG_COLOR: ['couleur du fond', 'background colour'], LINE_CMP: ['numéro de la ligne qui déclenche une interruption', 'number of the line that raises an interrupt'],
    VCOUNT: ['ligne de l\'écran en train d\'être dessinée', 'line of the screen being drawn'], FRAME: ['nombre d\'images depuis le départ', 'number of frames since the start'],
    GPU_STATUS: ['état de l\'image : le bit 0 vaut 1 pendant le retour d\'image', 'state of the picture: bit 0 is 1 during the vertical blank'],
    SPR_CHR: ['adresse des dessins des sprites', 'address of the pictures of the sprites'], SPR_COUNT: ['nombre de sprites à afficher', 'number of sprites to show'],
    LAYER_CTRL: ['réglages d\'un plan de décor', 'settings of a layer'], LAYER_CHR: ['adresse des dessins d\'un plan', 'address of the pictures of a layer'],
    LAYER_SCROLLX: ['défilement horizontal d\'un plan', 'horizontal scrolling of a layer'], LAYER_SCROLLY: ['défilement vertical d\'un plan', 'vertical scrolling of a layer'],
    MASTER_VOL: ['volume général', 'main volume'],
    IN_P1: ['boutons du joueur 1, un bit par bouton', 'buttons of player 1, one bit per button'], IN_P2: ['boutons du joueur 2, un bit par bouton', 'buttons of player 2, one bit per button'],
    IN_P3: ['boutons du joueur 3, un bit par bouton', 'buttons of player 3, one bit per button'], IN_P4: ['boutons du joueur 4, un bit par bouton', 'buttons of player 4, one bit per button'],
    IRQ_STATUS: ['interruptions en attente', 'interrupts waiting'], IRQ_ENABLE: ['interruptions autorisées', 'interrupts allowed'],
    CYCLE_LO: ['compteur de cycles du processeur (50 millions par seconde)', 'cycle counter of the processor (50 million per second)'],
    DMA_SRC: ['copie automatique : adresse de départ', 'automatic copy: source address'], DMA_DST: ['copie automatique : adresse d\'arrivée', 'automatic copy: destination address'],
    DMA_LEN: ['copie automatique : longueur', 'automatic copy: length'], DMA_CTRL: ['copie automatique : mise en route', 'automatic copy: start'],
    DEBUG_OUT: ['écrit un caractère dans la console de debug', 'writes a character to the debug console'],
  };
  const SPRITE_FIELDS = { 0: ['x', 'x'], 2: ['y', 'y'], 4: ['dessin', 'picture'], 6: ['palette', 'palette'], 7: ['attributs (visible, miroirs…)', 'attributes (visible, mirrors…)'], 8: ['largeur', 'width'], 9: ['hauteur', 'height'], 12: ['zoom horizontal', 'horizontal zoom'], 14: ['zoom vertical', 'vertical zoom'] };
  const PSG_FIELDS = { 0: ['fréquence (en seizièmes de hertz)', 'frequency (in sixteenths of a hertz)'], 4: ['forme d\'onde', 'waveform'], 5: ['rapport cyclique', 'duty cycle'], 6: ['volume à gauche', 'left volume'], 7: ['volume à droite', 'right volume'] };

  const TEXT = {
    param: ['Prépare l\'appel à %1 : %2 est le paramètre « %3 »%4.', 'Gets the call to %1 ready: %2 is the parameter “%3”%4.'],
    callKnown: ['%1 : %2.', '%1: %2.'],
    callWith: ['Paramètres : %1.', 'Parameters: %1.'],
    callOwn: ['%1 est une fonction de ton programme. Pas (F7) y entre, F8 la fait d\'un coup.', '%1 is a function of your program. Step (F7) enters it, F8 runs it at once.'],
    callLib: ['%1 est une fonction de la bibliothèque : elle est faite d\'un coup, sauf si « entrer dans la bibliothèque » est coché.', '%1 is a function of the library: it is run at once, unless “enter the library” is ticked.'],
    fnDoc: ['Commentaire au-dessus de %1 : %2', 'Comment above %1: %2'],
    result: ['a0 est la réponse de %1 : %2, donc %3.', 'a0 is the answer of %1: %2, so %3.'],
    resultRaw: ['a0 est la réponse de %1 : %2.', 'a0 is the answer of %1: %2.'],
    loop: ['Saut en arrière : c\'est une boucle. Tour n° %1 terminé, on recommence.', 'A jump backwards: this is a loop. Turn no. %1 is over, here we go again.'],
    loopAgain: ['Saut en arrière : c\'est une boucle, on recommence.', 'A jump backwards: this is a loop, here we go again.'],
    loopFrame: ['La boucle contient wait_frame : un tour par image, 60 par seconde.', 'The loop contains wait_frame: one turn per frame, 60 per second.'],
    loopSelf: ['L\'instruction saute sur elle-même : le programme reste ici pour toujours, seules les interruptions tournent encore.', 'The instruction jumps to itself: the program stays here for ever, only the interrupts still run.'],
    loopOut: ['La condition de la boucle est fausse : elle s\'arrête, et le programme continue plus bas.', 'The condition of the loop is false: it stops, and the program goes on below.'],
    loopEnd: ['La condition de la boucle est fausse : elle s\'arrête, au tour n° %1.', 'The condition of the loop is false: it stops, at turn no. %1.'],
    skip: ['Saut en avant : les %1 instructions suivantes ne seront pas exécutées.', 'A jump forward: the next %1 instructions will not be run.'],
    skip1: ['Saut en avant : l\'instruction suivante ne sera pas exécutée.', 'A jump forward: the next instruction will not be run.'],
    noSkip: ['On ne saute pas : on entre dans les %1 instructions placées avant %2.', 'No jump: we enter the %1 instructions placed before %2.'],
    noSkip1: ['On ne saute pas : l\'instruction placée avant %2 va être exécutée.', 'No jump: the instruction placed before %2 will be run.'],
    push: ['La pile grandit vers les adresses basses : %1 octets sont réservés.', 'The stack grows towards the low addresses: %1 bytes are reserved.'],
    pop: ['%1 octets de la pile sont rendus : sp remonte.', '%1 bytes of the stack are given back: sp goes up again.'],
    save: ['%1 est mis à l\'abri sur la pile.', '%1 is put in a safe place on the stack.'],
    saveRa: ['ra est mis à l\'abri sur la pile : un call l\'effacerait, et la fonction ne saurait plus où retourner.', 'ra is put in a safe place on the stack: a call would overwrite it, and the function would not know where to go back.'],
    restore: ['%1 est relu sur la pile.', '%1 is read back from the stack.'],
    change: ['En mémoire, %1 passe de %2 à %3.', 'In memory, %1 goes from %2 to %3.'],
    same: ['%1 contenait déjà %2 : rien ne change.', '%1 already held %2: nothing changes.'],
    hw: ['%1 est un registre du matériel : %2.', '%1 is a hardware register: %2.'],
    sprite: ['C\'est la table des sprites : sprite %1, %2.', 'This is the sprite table: sprite %1, %2.'],
    psg: ['C\'est le circuit de son : canal %1, %2.', 'This is the sound chip: channel %1, %2.'],
    palette: ['C\'est la table des couleurs : couleur n° %1.', 'This is the colour table: colour no. %1.'],
    map: ['C\'est la carte du plan %1 : case n° %2.', 'This is the map of layer %1: cell no. %2.'],
    chr: ['C\'est la mémoire des dessins.', 'This is the memory of the pictures.'],
    nv: ['C\'est la mémoire sauvegardée, gardée quand la console s\'éteint.', 'This is the saved memory, kept when the console is off.'],
    rom: ['La donnée vient de la ROM : elle se lit, mais ne se modifie pas.', 'The data comes from the ROM: it can be read, but not changed.'],
    char: ['%1 est le code du caractère « %2 ».', '%1 is the code of the character “%2”.'],
    string: ['À cette adresse se trouve le texte « %1 ».', 'At this address is the text “%1”.'],
    neg: ['Un nombre négatif s\'écrit en « complément à deux » : %1 donne %2.', 'A negative number is written in “two\'s complement”: %1 gives %2.'],
    overflow: ['Le vrai résultat ne tient pas dans 32 bits : il déborde et change de signe.', 'The true result does not fit in 32 bits: it overflows and changes sign.'],
    bits: ['En binaire : %1 %2 %3 donne %4.', 'In binary: %1 %2 %3 gives %4.'],
    shift: ['En binaire : %1 devient %2.', 'In binary: %1 becomes %2.'],
    counter: ['%1 avance de %2.', '%1 goes up by %2.'], counterDown: ['%1 recule de %2.', '%1 goes down by %2.'],
    roleS: ['%1 est un registre s : les fonctions appelées le rendent intact.', '%1 is an s register: the functions called give it back unchanged.'],
    roleT: ['%1 est un registre t, temporaire : le prochain call pourra l\'effacer.', '%1 is a t register, temporary: the next call may overwrite it.'],
    roleA: ['%1 est un registre a : il sert à passer les paramètres, et a0 à rendre la réponse. Un call peut l\'effacer.', '%1 is an a register: used to pass the parameters, and a0 to give the answer. A call may overwrite it.'],
    irq: ['Une interruption attend : avant cette instruction, le processeur va s\'occuper d\'elle (%1), puis reviendra ici.', 'An interrupt is waiting: before this instruction, the processor will deal with it (%1), then come back here.'],
    irqDone: ['interruption : %1 s\'est exécutée, puis le programme a repris', 'interrupt: %1 has run, then the program went on'],
    irqEnter: ['interruption : le processeur saute à %1', 'interrupt: the processor jumps to %1'],
    // journal
    became: ['%1 : %2 → %3', '%1: %2 → %3'],
    already: ['%1 contenait déjà %2', '%1 already held %2'],
    touched: ['registres modifiés par la fonction : %1', 'registers changed by the function: %1'],
  };
  // labels of the kinds of notes
  const KINDS = { source: ['ton source', 'your source'], why: ['à quoi ça sert', 'what it is for'], memory: ['mémoire', 'memory'], bits: ['les bits', 'the bits'], register: ['registre', 'register'], lesson: ['l\'instruction', 'the instruction'] };

  class MonocoreNarrator {
    constructor(dbg) { this.d = dbg; this.reset(); }
    reset() { this.told = new Set(); this.forget(false); }          // another start of the program
    // turns: pc of a jump backwards -> { n, to, depth }: turns made, start of the loop, depth in the calls.
    // blind: part of the program has run unseen (full speed), the turns already made are not known
    forget(blind) { this.turns = new Map(); this.blind = blind; this.depth = 0; }
    turn(pc) { const l = this.turns.get(pc); return l ? l.n + 1 : this.blind ? 0 : 1; }        // 0: not known
    count(i, pc) {                 // just before the instruction at pc runs
      for (const [at, l] of this.turns) if (this.depth < l.depth || (this.depth === l.depth && (pc < l.to || pc > at))) l.n = 0;
      const op = i & 0x7f, x = this.d.m.regs;
      if (op !== 0x63 && !(op === 0x6f && !((i >> 7) & 31))) return;
      const to = op === 0x63 ? D.branchTarget(i, pc) : this.d.jumpTarget(i, pc);
      if (to >= pc) return;
      const again = op === 0x6f || MonocoreNarrator.taken((i >> 12) & 7, x[(i >> 15) & 31], x[(i >> 20) & 31]), n = this.turn(pc);
      if (!again) this.turns.set(pc, { n: 0, to, depth: this.depth });
      else if (n) this.turns.set(pc, { n, to, depth: this.depth });
    }

    get en() { return this.d.m.constructor.lang === 'en' ? 1 : 0; }
    say(key, ...a) { return TEXT[key][this.en].replace(/%(\d)/g, (_, k) => a[k - 1]); }
    kind(k) { return KINDS[k][this.en]; }

    // ---------------------------------------------------------------- reading the program
    // memory that can be read at any time without side effect: ROM, WRAM, and nothing of the hardware
    plain(a) { return a < this.d.m.romSize || (a >= 0x10000000 && a < 0x10020000); }
    string(a) {                    // text at an address, or null
      const bytes = [];
      for (let k = 0; k < 200; k++) {
        if (!this.plain(a + k)) return null;
        const c = this.d.m.read(a + k, 1);
        if (!c) break;
        if (c < 32 || c === 127) return null;
        bytes.push(c);
      }
      if (!bytes.length) return null;
      const s = new TextDecoder().decode(new Uint8Array(bytes));
      if (s.includes('\ufffd')) return null;
      return s.length > 40 ? s.slice(0, 40) + '…' : s;
    }
    // address called by the instruction at pc (jal, or auipc + jalr), else null. size: bytes of the call
    callAt(pc) {
      const i = this.d.fetch(pc), op = i & 0x7f, rd = (i >> 7) & 31;
      if (op === 0x6f && rd === 1) return { to: this.d.jumpTarget(i, pc), size: 4 };
      if (op !== 0x17) return null;
      const n = this.d.fetch(pc + 4);
      if ((n & 0x7f) !== 0x67 || ((n >> 7) & 31) !== 1 || ((n >> 15) & 31) !== rd) return null;
      return { to: (pc + (i & 0xfffff000) + (n >> 20)) >>> 0, size: 8 };
    }
    // { name, own, easy } of a function
    fn(a) {
      const own = this.d.info ? this.d.own(a) : false, name = this.d.labels(a)[0] || this.d.target(a);
      return { a, name, own, easy: !own && Object.prototype.hasOwnProperty.call(EASY, name) ? EASY[name] : null };
    }
    // the call for which register a<k> is being prepared by the instruction at pc
    nextCall(pc, reg) {
      for (let a = pc + 4, n = 0; n < 20; n++, a += 4) {
        if (this.d.labels(a).length) return null;
        const c = this.callAt(a);
        if (c) return this.fn(c.to);
        const i = this.d.fetch(a), op = i & 0x7f;
        if (op === 0x63 || op === 0x6f || op === 0x67 || op === 0x73) return null;
        if (op !== 0x23 && ((i >> 7) & 31) === reg) {
          // la: the second half completes the same register; otherwise the value is replaced
          const first = this.d.fetch(pc) & 0x7f;
          if (!(a === pc + 4 && (first === 0x17 || first === 0x37) && ((i >> 15) & 31) === reg)) return null;
        }
      }
      return null;
    }
    previousCall(pc) {             // the function that has just returned here
      if (this.d.labels(pc).length) return null;
      let c = this.callAt(pc - 8);
      if (!c || c.size !== 8) { c = this.callAt(pc - 4); if (!c || c.size !== 4) return null; }
      return this.fn(c.to);
    }
    value(v, kind) {
      const i = this.en;
      if (kind === 's') { const s = this.string(v >>> 0); if (s !== null) return i ? '“' + s + '”' : '« ' + s + ' »'; }
      if (kind === 'b') { const l = BUTTONS.filter((_, k) => v >> k & 1).map((b) => b[i]); if (l.length && !(v >>> 12)) return num(v) + ' (' + l.join(' + ') + ')'; }
      if (kind === 'f' && v >= 60 && v < 4000) {
        const n = Math.round(12 * Math.log2(v / 440)) + 69;
        if (Math.round(440 * 2 ** ((n - 69) / 12)) === v) return v + ' Hz (' + NOTES[n % 12][i] + (i ? ' ' : ', octave ') + (Math.floor(n / 12) - 1) + ')';
        return v + ' Hz';
      }
      const name = (v >>> 0) >= 0x10000000 && this.d.name(v);
      return name || num(v);
    }
    // comment at the end of a line of source: // or # (in assembly) or /* */
    static comment(line, asm) {
      let quote = '';
      for (let k = 0; k < line.length; k++) {
        const c = line[k];
        if (quote) { if (c === '\\') k++; else if (c === quote) quote = ''; continue; }
        if (c === '"' || c === '\'') quote = c;
        else if (c === '/' && line[k + 1] === '/') return line.slice(k + 2).trim();
        else if (c === '/' && line[k + 1] === '*') return line.slice(k + 2).replace(/\*\/.*/, '').trim();
        else if (c === '#' && asm && line.slice(0, k).trim()) return line.slice(k + 1).trim();
      }
      return '';
    }
    sourceComment(pc) {
      const at = this.d.lineAt.get(pc);
      if (!at) return '';
      return MonocoreNarrator.comment(this.d.sourceLines(at.file)[at.line - 1] || '', this.assembly(at.file));
    }
    assembly(file) { return /\.[sS]$/.test(this.d.info.files[file].name || ''); }
    functionComment(a) {           // the lines of comment just above a function
      const at = this.d.lineAt.get(a);
      if (!at) return '';
      const lines = this.d.sourceLines(at.file), name = this.d.labels(a)[0];
      let k = at.line - 1;
      while (k >= 0 && at.line - k < 8 && !new RegExp('\\b' + name + '\\b').test(lines[k])) k--;
      const text = [];
      for (k--; k >= 0 && /^\s*\/\//.test(lines[k]); k--) text.unshift(lines[k].replace(/^\s*\/\/[\s-]*/, '').trim());
      return text.join(' ').trim().slice(0, 200);
    }

    // ---------------------------------------------------------------- notes on the instruction to come
    notes() {
      const d = this.d, m = d.m, pc = m.pc, out = [];
      const add = (kind, text) => { if (text) out.push({ kind, text }); };
      if (m.halted) return out;
      if (d.interrupt()) { add('why', this.say('irq', d.address(m.mtvec & ~3))); return out; }
      const i = d.fetch(pc), text = d.disassemble(i, pc);
      if (text === null) return out;
      add('source', this.sourceComment(pc));
      if (!m.wfi) this.purpose(i, pc, add);
      const name = text.split(' ')[0], key = SAME[name] || name;
      if (LESSON[key]) out.push({ kind: 'lesson', text: LESSON[key][this.en], once: key });
      return out;
    }

    purpose(i, pc, add) {
      const d = this.d, m = d.m, x = m.regs, op = i & 0x7f, f3 = (i >> 12) & 7, f7 = i >>> 25;
      const nd = (i >> 7) & 31, n1 = (i >> 15) & 31, n2 = (i >> 20) & 31, imm = i >> 20;
      const writes = op !== 0x63 && op !== 0x23 && op !== 0x0f && op !== 0x73 && nd !== 0;
      const two = op === 0x33 || op === 0x63 || op === 0x23;
      // the answer of the function called just before
      const reads0 = (op !== 0x37 && op !== 0x17 && op !== 0x6f && n1 === 10) || (two && n2 === 10);
      const back = reads0 ? this.previousCall(pc) : null;
      if (back && back.easy && back.easy[3]) add('why', this.answer(back));

      if (op === 0x6f || op === 0x67) { this.jump(i, pc, nd, add); return; }
      if (op === 0x63) { this.branch(i, pc, f3, x[n1], x[n2], add); return; }
      if (op === 0x17) {
        const c = this.callAt(pc);
        if (c) { const f = this.fn(c.to); if (f.easy) add('why', this.say('callKnown', f.name, f.easy[1 + this.en])); return; }
      }
      // parameter of the next call
      let told = false;
      if (writes && nd >= 10 && nd <= 17) {
        const f = this.nextCall(pc, nd), p = f && f.easy && f.easy[0][nd - 10];
        if (p) {
          let v = '';
          if (op === 0x13 && p[2]) v = ', ' + this.value(this.result(i), p[2]);
          add('why', this.say('param', f.name, REG[nd], p[this.en], v)); told = true;
        }
      }
      if (op === 0x03 || op === 0x23) this.memory(i, pc, op === 0x23, f3, nd, n1, n2, add);
      if (op === 0x13 && f3 === 0) {
        if (nd === 2 && n1 === 2 && imm) add('why', this.say(imm < 0 ? 'push' : 'pop', Math.abs(imm)));
        else if (nd && nd === n1 && imm && (d.fetch(pc - 4) & 0x7f) !== 0x17 && (d.fetch(pc - 4) & 0x7f) !== 0x37) add('why', this.say(imm > 0 ? 'counter' : 'counterDown', REG[nd], Math.abs(imm)));
        if (n1 && (d.fetch(pc - 4) & 0x7f) === 0x17 && !told) { const s = this.string((x[n1] + imm) >>> 0); if (s !== null) add('memory', this.say('string', s)); }
      }
      if (writes && nd !== 2 && (op === 0x13 || op === 0x33)) {
        const v = this.result(i);
        if (v !== null) this.binary(op, f3, f7, x[n1], op === 0x33 ? x[n2] : f3 === 1 || f3 === 5 ? n2 : imm, v, n1, add);
      }
      if (writes && nd > 4 && !told) add('register', this.say(nd >= 10 && nd <= 17 ? 'roleA' : nd === 8 || nd === 9 || (nd >= 18 && nd <= 27) ? 'roleS' : 'roleT', REG[nd]));
    }

    // result of an addition, a shift or a logical operation; null for the others
    result(i) {
      const x = this.d.m.regs, reg = (i & 0x7f) === 0x33, f3 = (i >> 12) & 7, f7 = i >>> 25, a = x[(i >> 15) & 31];
      if (reg && f7 === 1) return f3 ? null : Math.imul(a, x[(i >> 20) & 31]);
      const b = reg ? x[(i >> 20) & 31] : i >> 20;
      switch (f3) {
        case 0: return reg && f7 ? (a - b) | 0 : (a + b) | 0;
        case 1: return a << (b & 31);
        case 4: return a ^ b;
        case 5: return f7 & 0x20 ? a >> (b & 31) : (a >>> (b & 31)) | 0;
        case 6: return a | b;
        case 7: return a & b;
      }
      return null;
    }

    binary(op, f3, f7, a, b, v, n1, add) {
      const mul = op === 0x33 && f7 === 1;
      const width = (...l) => (l.some((w) => w < 0 || w > 0xffff) ? 32 : l.some((w) => w > 0xff) ? 16 : 8);
      const bin = (w, n) => (w >>> 0).toString(2).padStart(n, '0').slice(-n).replace(/(?=(?:.{4})+$)/g, ' ').trim();
      if (!mul && (f3 === 4 || f3 === 6 || f3 === 7) && !(f3 === 4 && b === -1)) {
        const n = width(a, b, v);
        add('bits', this.say('bits', bin(a, n), { 4: 'xor', 6: 'or', 7: 'and' }[f3], bin(b, n), bin(v, n)));
      } else if (!mul && (f3 === 1 || f3 === 5)) { const n = width(a, v); add('bits', this.say('shift', bin(a, n), bin(v, n))); }
      else if (!mul && f3 === 0) {
        const exact = op === 0x33 && f7 ? a - b : a + b;
        if (exact !== v) add('bits', this.say('overflow'));
        else if (v < 0 && v > -1000000) add('bits', this.say('neg', num(v), hex(v, 8)));
      }
    }

    jump(i, pc, nd, add) {
      const d = this.d, to = d.jumpTarget(i, pc);
      if (i === 0x00008067) return;
      if (nd === 1) {
        const f = this.fn(to);
        if (f.easy) {
          add('why', this.say('callKnown', f.name, f.easy[1 + this.en]));
          if (f.easy[0].length) add('why', this.say('callWith', f.easy[0].map((p, k) => p[this.en] + ' = ' + this.value(d.m.regs[10 + k], p[2])).join(', ')));
        } else if (d.info) {
          add('why', this.say(f.own ? 'callOwn' : 'callLib', f.name));
          const c = f.own && this.functionComment(to);
          if (c) add('why', this.say('fnDoc', f.name, c));
        }
        return;
      }
      if (nd === 0 && (i & 0x7f) === 0x6f) {
        if (to === pc) add('why', this.say('loopSelf'));
        else if (to < pc) this.loop(pc, to, add);
        else if (to > pc + 4) add('why', this.skip((to - pc) / 4 - 1));
      }
    }
    skip(n) { return this.say(n > 1 ? 'skip' : 'skip1', n); }
    loop(pc, to, add) {
      const n = this.turn(pc);
      add('why', n ? this.say('loop', n) : this.say('loopAgain'));
      if (pc - to > 4000) return;
      for (let a = to; a < pc; a += 4) { const c = this.callAt(a); if (c && this.fn(c.to).easy === EASY.wait_frame) { add('why', this.say('loopFrame')); return; } }
    }
    static taken(f3, a, b) { return [a === b, a !== b, false, false, a < b, a >= b, a >>> 0 < b >>> 0, a >>> 0 >= b >>> 0][f3]; }
    branch(i, pc, f3, a, b, add) {
      const to = D.branchTarget(i, pc), yes = MonocoreNarrator.taken(f3, a, b), skipped = (to - pc) / 4 - 1;
      if (to < pc) { if (yes) this.loop(pc, to, add); else { const n = this.turn(pc); add('why', n ? this.say('loopEnd', n) : this.say('loopOut')); } }
      else if (to > pc && skipped > 0) add('why', yes ? this.skip(skipped) : this.say(skipped > 1 ? 'noSkip' : 'noSkip1', skipped, this.d.target(to)));
    }

    memory(i, pc, write, f3, nd, n1, n2, add) {
      const d = this.d, m = d.m, { addr, size } = d.access(pc), reg = REG[write ? n2 : nd];
      if (n1 === 2) { add('why', this.say(write ? (n2 === 1 ? 'saveRa' : 'save') : 'restore', reg)); return; }
      const hw = d.hardware[addr & ~3], known = hw && HARDWARE[hw.replace(/\(.*/, '')];
      if (known) { add('memory', this.say('hw', hw, known[this.en])); return; }
      const field = (table, o) => (table[o] ? table[o][this.en] : '+' + o);
      if (addr >= 0x20010000 && addr < 0x20020000) add('memory', this.say('palette', (addr - 0x20010000) >> 1));
      else if (addr >= 0x20020000 && addr < 0x20040000) add('memory', this.say('sprite', (addr - 0x20020000) >> 4, field(SPRITE_FIELDS, addr & 15)));
      else if (addr >= 0x20040000 && addr < 0x20050000) add('memory', this.say('map', (addr - 0x20040000) >> 14, (addr & 0x3fff) >> 2));
      else if (addr >= 0x200C0000 && addr < 0x20100000) add('memory', this.say('chr'));
      else if (addr >= 0x30000400 && addr < 0x30000480) add('memory', this.say('psg', (addr - 0x30000400) >> 4, field(PSG_FIELDS, addr & 15)));
      else if (addr >= 0x18000000 && addr < 0x19000000) add('memory', this.say('nv'));
      if (!this.plain(addr)) return;
      const mask = size === 4 ? -1 : size === 2 ? 0xffff : 0xff, v = m.read(addr, size) & mask;
      if (write) {
        const w = m.regs[n2] & mask, name = d.name(addr) || hex(addr);
        add('memory', v === w ? this.say('same', name, num(v)) : this.say('change', name, num(v), num(w)));
      } else {
        if (addr < m.romSize) add('memory', this.say('rom'));
        if (size === 1 && v > 32 && v < 127) add('memory', this.say('char', v, String.fromCharCode(v)));
      }
    }
    answer(f) {
      const r = f.easy[3], v = this.d.m.regs[10];
      return r.length === 2 ? this.say('resultRaw', f.name, num(v) + ', ' + r[this.en]) : this.say('result', f.name, num(v), r[(v ? 2 : 0) + this.en]);
    }

    // ---------------------------------------------------------------- journal
    // before(): call it just before a step; after(entry) once the step is finished. An entry is
    // { pc, code, text, notes, results }. In the notes of the journal, each lesson is given only once.
    before() {
      const d = this.d, m = d.m, i = d.fetch(m.pc), pc = m.pc;
      const e = { pc, code: '', text: '', notes: [], results: [], regs: Int32Array.from(m.regs), call: null, rd: 0, back: false, irq: false };
      if (m.wfi) e.code = 'wfi'; else e.code = (d.disassemble(i, pc) || hex(i, 8)).replace(/ +/, ' ');
      if (d.interrupt()) { e.irq = true; e.code = '⚡'; return e; }
      e.text = d.explain();
      for (const n of this.notes()) {
        const key = n.once || (n.kind === 'register' ? n.text : '');
        if (key) { if (this.told.has(key)) continue; this.told.add(key); }
        e.notes.push(n);
      }
      if (d.isCall(i) && !m.wfi) e.call = this.fn(d.jumpTarget(i, pc));
      const o = i & 0x7f;
      if (!m.wfi && o !== 0x63 && o !== 0x23 && o !== 0x0f && o !== 0x73 && !e.call) e.rd = (i >> 7) & 31;
      e.back = !m.wfi && (i === 0x00008067 || i === 0x30200073);
      if (!m.wfi) this.count(i, pc);
      return e;
    }
    after(e) {
      const d = this.d, m = d.m, changed = [], show = (n, v) => (n < 3 ? hex(v) : num(v));
      for (let n = 1; n < 32; n++) if (m.regs[n] !== e.regs[n]) changed.push(n);
      if (e.irq) { const h = d.target(m.mtvec & ~3); e.text = m.pc === e.pc ? this.say('irqDone', h) : this.say('irqEnter', h); }
      if (e.irq ? m.pc !== e.pc : e.call && m.pc !== ((e.pc + 4) >>> 0)) this.depth++; else if (e.back) this.depth--;
      if (e.irq) { /* nothing else has changed for the program */ } else if (e.call && m.pc === ((e.pc + 4) >>> 0)) {     // the function has run and come back
        if (e.call.easy && e.call.easy[3]) e.results.push(this.answer(e.call));
        const l = changed.filter((n) => n !== 1);
        if (l.length) e.results.push(this.say('touched', l.map((n) => REG[n]).join(', ')));
      } else if (!changed.length && e.rd) e.results.push(this.say('already', REG[e.rd], show(e.rd, m.regs[e.rd])));
      else for (const n of changed) e.results.push(this.say('became', REG[n], show(n, e.regs[n]), show(n, m.regs[n])));
      e.regs = null;
      return e;
    }
  }

  MonocoreNarrator.EASY = EASY;
  root.MonocoreNarrator = MonocoreNarrator;
  if (typeof module !== 'undefined' && module.exports) module.exports = MonocoreNarrator;
})(typeof window !== 'undefined' ? window : globalThis);
