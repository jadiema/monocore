// MONOCORE-1 "mc": the low-level SDK, in C, with no assembly language.
//
// For writing or porting complex games: direct hardware access, interrupts in C (VBLANK, line,
// timers), raster effects, a shadow sprite table sent by DMA, CHR RAM, variable resolution,
// PCM/PSG sound, dynamic memory (malloc) and a small libc (string.h, stdlib.h, stdio.h).
// Selected in project.txt with "library = mc" (instead of the easy library).
// The raw registers of monocore.h can still be used alongside. Documentation: SDK_MC.md.
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>
#include "monocore.h"

// ================================================================ system
void     mc_init(void);                     // call once, at the start of main()
void     mc_frame(void);                    // waits for the next frame, then: sprites (DMA), inputs, music
extern volatile uint32_t mc_frames;         // frames so far (counted by the VBLANK interrupt)
uint64_t mc_cycles(void);                   // CPU cycles since start-up (50 MHz)
uint32_t mc_micros(void);                   // microseconds since start-up (wraps after 71 minutes)

typedef void (*mc_handler_t)(void);
void mc_on_vblank(mc_handler_t fn);         // called at the start of each vertical blank (or NULL)
void mc_on_timer(int timer, uint32_t hz, mc_handler_t fn);   // timer 0 or 1; hz = 0 stops it
static inline void mc_irq_off(void) { irq_global_disable(); }
static inline void mc_irq_on(void)  { irq_global_enable(); }

// Raster effects: fn is called just before line "line" is rendered, and what it writes (palette,
// scrolling, registers) applies from that line on. Up to 64 effects per frame, added in any
// order; they stay active from one frame to the next.
#define MC_RASTER_MAX 64
int  mc_raster_add(int line, mc_handler_t fn);   // returns a number, or -1 when the table is full
extern volatile int mc_raster_line;         // inside fn: line of the effect being run
void mc_raster_clear(void);

// Debug output (DEBUG_OUT): shown by the simulators, ignored by the FPGA.
void mc_debug_putc(char c);
void mc_debug(const char *fmt, ...);        // reduced printf: %d %u %x %X %s %c %p %%, width and 0

// ================================================================ video
// 224-384 x 192-288; 0, 0 = 320 x 240. Hardware version 5: width up to 640 with 270 lines or fewer, and a
// height of 384-512 selects the interlaced mode (fields of height / 2 lines, e.g. 640 x 480): VCOUNT, LINE_CMP
// and mc_raster_add then count field lines, everything else uses lines of the full picture.
void mc_video_mode(int width, int height);
int  mc_screen_w(void);
int  mc_screen_h(void);                     // full picture height, also when interlaced
int  mc_interlaced(void);
int  mc_field(void);                        // parity of the current field: picture line = 2 * VCOUNT + mc_field()
void mc_display(uint32_t flags);            // DISP_ON | DISP_LAYER(n) | DISP_SPRITES | DISP_ROT(r); keeps the mode's DISP_INTERLACE

// colours: 256 palettes of 16 colours (4096 RGB555 entries); in 8 bpp, one palette = 16 x 16
#define MC_RGB(r, g, b) RGB555(r, g, b)
void mc_color(int index, uint16_t rgb555);                    // index 0-4095
void mc_palette(int pal, const uint16_t *colors, int count);  // from palette pal on (DMA)
void mc_background(int index);                                // background colour = PALETTE[index]
void mc_palette8(int pal, const void *colors);                // 256 colours (a maps8 _pal): palettes pal to pal + 15
// fades: colours pal * 16 to pal * 16 + count - 1 set from "colors" (keep the original colours there, a _pal
// of build.py or a uint16_t table) mixed with black or white; level 256 = the colours as they are, 0 = all
// black (or white). mc_fade_to mixes with any RGB555 colour.
void mc_fade(int pal, int count, const void *colors, int level, bool to_white);
void mc_fade_to(int pal, int count, const void *colors, int level, uint16_t target);

// layers (0-3): 8 or 16 pixel tiles, 4 or 8 bpp, maps of 32/64/128 tiles a side (4096 entries at most)
#define MC_TILE8   0
#define MC_TILE16  LC_TILE16
#define MC_4BPP    0
#define MC_8BPP    LC_8BPP
void mc_layer(int n, const void *chr, uint32_t flags, int map_w, int map_h, int prio);
void mc_layer_scroll(int n, int x, int y);
void mc_layer_linescroll(int n, bool on);
static inline volatile linescroll_t *mc_linescroll(int n) { return LINESCROLL(n); }
static inline volatile uint32_t *mc_tilemap(int n) { return TILEMAP(n); }
#define MC_TILE(tile, pal, flags) (TILE(tile, pal) | (flags))   // flags: T_HFLIP T_VFLIP T_PRIO
void mc_tile(int n, int x, int y, uint32_t entry);
void mc_tilemap_fill(int n, uint32_t entry);
void mc_tilemap_load(int n, const uint32_t *entries, int count);   // DMA
// maps of build.py (maps = level.png -> level_chr, level_map, level_width, level_height, level_pal):
// layer n set to 16 x 16 tiles with the map's graphics, a map size that holds it (4096 entries at most,
// the rest cut off), the map written with palette pal, the layer's priority kept; scrolling left as is
void mc_map_show(int n, const void *chr, const void *map, int w, int h, int pal);    // maps = (4 bpp)
void mc_map8_show(int n, const void *chr, const void *map, int w, int h, int pal);   // maps8 = (8 bpp)

// CHR RAM: 128 KB of graphics that can be changed at run time (decompression, fonts, effects)
#define MC_CHRRAM      ((volatile uint8_t *)CHRRAM_BASE)
#define MC_CHRRAM_SIZE 0x20000u
void mc_chr_upload(uint32_t offset, const void *src, uint32_t bytes);   // DMA
#define MC_CHR(offset) ((const void *)(uintptr_t)(CHRRAM_BASE + (offset)))   // address for mc_layer / mc_sprite_sheet

// sprites: 512 entries, a shadow table in WRAM sent by DMA at each mc_frame()
// Size in 8-pixel cells (1-32); zoom 0x100 = 1, 0x200 = 2; priority 0-7.
// A sprite of priority p is drawn over layer pixels whose effective priority is <= p
// (effective priority of a layer = prio * 2 + the T_PRIO bit of the tile); between sprites,
// the lowest number is in front.
#define MC_SPRITES 512
extern sprite_t mc_spr[MC_SPRITES];
void mc_sprite_sheet(const void *chr);      // sprite graphics (ROM or CHR RAM)
// the sprite sheets of build.py (sprites = a.png b.png) follow each other in ROM from MC_SHEETS:
// with mc_sprite_sheet(MC_SHEETS), MC_CELL(b_chr) is the first cell of sheet b (from the addresses)
extern const uint8_t easy_sprite_chr[];
#define MC_SHEETS ((const void *)easy_sprite_chr)
#define MC_CELL(chr) ((int)(((const uint8_t *)(chr) - easy_sprite_chr) / 32))
void mc_sprite(int n, int x, int y, int cell, int w, int h, int pal, int prio);
void mc_sprite_zoom(int n, int zoomx, int zoomy);
void mc_sprite_flip(int n, bool h, bool v);
void mc_sprite_8bpp(int n, bool on);
void mc_sprite_hide(int n);
void mc_sprites_hide_all(void);
void mc_sprites_used(int count);            // entries scanned by the hardware (default 512)

// text with the SDK font (8x8 cells, 4 bpp, 128 glyphs) on any layer; UTF-8: the French letters
// é è ê ë à â ç î ï ô ù û ü œ, their capitals (but Ü), « » … ° € (sdk/font_fr.h); other accented
// letters lose their accent, unknown characters show as ?
void mc_text_layer(int n, int prio);        // sets layer n up for text (font palette in palette 0)
void mc_text(int n, int col, int row, const char *s, int pal);
int  mc_text_len(const char *s);            // characters (cells) of s, not bytes: for centring
void mc_text_clear(int n);

// ================================================================ sound
// 8 PCM voices (8/16-bit samples or OKI ADPCM, in ROM) and 8 PSG channels
void mc_pcm_play(int voice, const void *data, uint32_t samples, int format, uint32_t rate_hz,
                 uint32_t loop_start, int vol_l, int vol_r);   // loop_start = PCM_NOLOOP: once
void mc_pcm_stop(int voice);
uint32_t mc_pcm_pos(int voice);
void mc_psg(int ch, int wave, uint32_t freq_hz, int duty, int vol_l, int vol_r);   // PSG_SQUARE...
void mc_psg_freq16(int ch, uint32_t freq_1_16hz);
void mc_psg_volume(int ch, int vol_l, int vol_r);
void mc_master_volume(int vol);
// small sequencer (syntax of play() in easy, sharps only: "C D# E - . C5 ..."), stepped by mc_frame()
void mc_tune(int ch, const char *notes, int frames_per_beat, int volume);
void mc_tune_stop(int ch);
void mc_tune_wave(int ch, int wave, int duty);   // PSG_SQUARE (default, duty 128), PSG_TRIANGLE, PSG_SAW, PSG_NOISE

// ================================================================ inputs
uint32_t mc_pad(int player);                // raw state (IN_UP ... IN_COIN), player 1 to 4
uint32_t mc_pad_pressed(int player);        // buttons that went down since the previous frame
uint32_t mc_pad_released(int player);
uint32_t mc_sys(void);                      // IN_SYS
uint32_t mc_dip(void);                      // DIP switches
int  mc_hw_version(void);                   // 2 or more: pads 3-4, analog inputs and keyboard; 3: mouse; 4: MIDI
// analog inputs (0 on hardware version 1): stick 0 = left, 1 = right; -127 to +127, +Y = down
int  mc_stick_x(int player, int stick);
int  mc_stick_y(int player, int stick);
int  mc_paddle(int player);                 // 0-255
int  mc_spinner(int player);                // position, 0-65535 (wraps around)
int  mc_spinner_delta(int player);          // movement since the previous mc_frame()
// keyboard: key = KEY_xxx of monocore.h (PS/2 code, 0x100 + code for the extended keys)
bool mc_key(int key);                       // down now (state read by mc_frame)
bool mc_key_pressed(int key);               // went down since the previous frame
bool mc_key_released(int key);
int  mc_key_event(void);                    // next event: 0x200 if down, 0x100 if extended, + code; -1 = none
// mouse (hardware version 3): mc_frame() moves a pointer kept inside the screen
bool mc_mouse_present(void);                // a mouse has sent at least one packet
int  mc_mouse_x(void);                      // pointer, in pixels of the screen
int  mc_mouse_y(void);
int  mc_mouse_dx(void);                     // raw move since the previous frame (mouse counts)
int  mc_mouse_dy(void);                     // positive downwards
uint32_t mc_mouse_buttons(void);            // MOUSE_LEFT, MOUSE_RIGHT, MOUSE_MIDDLE held now
uint32_t mc_mouse_pressed(void);            // went down since the previous frame
uint32_t mc_mouse_released(void);
int  mc_mouse_wheel(void);                  // wheel notches since the previous frame (+ = turned away from you)
void mc_mouse_set(int x, int y);            // places the pointer
void mc_mouse_speed(int num, int den);      // pixels per mouse count, num/den (1/1 at start)
// MIDI in (hardware version 4): a USB MIDI keyboard (MidiLink on MiSTer, Web MIDI in the simulator)
// mc_midi_event: next complete message, status << 16 | data1 << 8 | data2, or -1; a note on with a
// velocity of 0 comes as a note off; system messages (clock, sysex...) are left out
int  mc_midi_event(void);
#define MIDI_STATUS(e)  (((e) >> 16) & 0xF0)    // MIDI_NOTE_OFF, MIDI_NOTE_ON, MIDI_CC, MIDI_PITCH...
#define MIDI_CHANNEL(e) (((e) >> 16) & 0x0F)    // 0-15
#define MIDI_DATA1(e)   (((e) >> 8) & 0x7F)     // note or controller number
#define MIDI_DATA2(e)   ((e) & 0x7F)            // velocity or value
#define MIDI_NOTE_OFF   0x80
#define MIDI_NOTE_ON    0x90
#define MIDI_AFTERTOUCH 0xA0
#define MIDI_CC         0xB0
#define MIDI_PROGRAM    0xC0
#define MIDI_PRESSURE   0xD0
#define MIDI_PITCH      0xE0                    // DATA1 low 7 bits, DATA2 high 7 bits (8192 = centre)

// ================================================================ memory
// WRAM 128 KB: .data, .bss, heap (malloc), then the stack (MC_STACK bytes at the top).
#define MC_STACK 16384
size_t mc_heap_free(void);                  // free bytes in the heap
#define MC_NVRAM      ((volatile uint8_t *)NVRAM_BASE)   // 32 KB, saved in saves/MONOCORE/<rom>.sav when the OSD opens (MiSTer)
#define MC_NVRAM_SIZE 0x8000u
static inline void mc_copy(volatile void *dst, const void *src, uint32_t n) { dma_copy(dst, src, n); }
static inline void mc_fill(volatile void *dst, uint32_t pattern, uint32_t n) { dma_fill(dst, pattern, n); }

// ================================================================ maths (16.16 fixed point)
typedef int32_t fix16;
#define FIX(x)        ((fix16)((x) * 65536))
#define FIX_INT(f)    ((int)((f) >> 16))
static inline fix16 fix_mul(fix16 a, fix16 b) { return (fix16)(((int64_t)a * b) >> 16); }
static inline fix16 fix_div(fix16 a, fix16 b) { return b ? (fix16)(((int64_t)a << 16) / b) : 0; }
fix16 mc_sin(int angle);                    // angle in 1024 steps per turn; result -1.0 to 1.0
fix16 mc_cos(int angle);
int   mc_atan2(int y, int x);               // angle in 1024 steps
uint32_t mc_isqrt(uint32_t v);
uint32_t mc_rand(void);                     // xorshift32
void     mc_srand(uint32_t seed);
