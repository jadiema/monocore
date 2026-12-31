// Made by sdk/tools/asm_inc.py from monocore.h (generated file, do not edit).
// MONOCORE-1 hardware for assembly programs: the names of monocore.h. A register is its address:
//     li t0, BG_COLOR
//     li t1, 4095
//     sw t1, 0(t0)
#pragma once

#define ROM_BASE             0x00000000
#define WRAM_BASE            0x10000000
#define NVRAM_BASE           0x18000000
#define GPU_BASE             0x20000000
#define PALETTE_BASE         0x20010000
#define SPRITES_BASE         0x20020000
#define TILEMAP_BASE         0x20040000
#define LINETAB_BASE         0x20080000
#define CHRRAM_BASE          0x200C0000
#define APU_BASE             0x30000000
#define IO_BASE              0x40000000
#define DISP_CTRL            (GPU_BASE + 0x000)
#define SCREEN_W             (GPU_BASE + 0x004)
#define SCREEN_H             (GPU_BASE + 0x008)
#define BG_COLOR             (GPU_BASE + 0x00C)
#define LINE_CMP             (GPU_BASE + 0x010)
#define VCOUNT               (GPU_BASE + 0x014)
#define FRAME                (GPU_BASE + 0x018)
#define GPU_STATUS           (GPU_BASE + 0x01C)
#define SPR_CHR              (GPU_BASE + 0x020)
#define SPR_COUNT            (GPU_BASE + 0x024)
#define SPR_PEAK             (GPU_BASE + 0x028)
#define DISP_ON              (1 << 0)
#define DISP_LAYER(n)        (1 << (1 + (n)))
#define DISP_SPRITES         (1 << 5)
#define DISP_ROT(r)          ((r) << 8)
#define DISP_INTERLACE       (1 << 10)   // hardware version 5: SCREEN_H = full height 384-512, fields of SCREEN_H / 2 lines
#define STATUS_VBLANK        (1 << 0)
#define STATUS_SPR_OVF       (1 << 1)
#define STATUS_FIELD         (1 << 2)   // parity of the current field (interlaced): picture line = 2 * VCOUNT + field
#define LAYER_CTRL(n)        (GPU_BASE + 0x100 + (n) * 0x20)
#define LAYER_CHR(n)         (GPU_BASE + 0x104 + (n) * 0x20)
#define LAYER_SCROLLX(n)     (GPU_BASE + 0x108 + (n) * 0x20)
#define LAYER_SCROLLY(n)     (GPU_BASE + 0x10C + (n) * 0x20)
#define LC_TILE16            (1 << 0)
#define LC_8BPP              (1 << 1)
#define LC_MAPW(c)           ((c) << 2)   // 0=32, 1=64, 2=128 tiles
#define LC_MAPH(c)           ((c) << 4)
#define LC_LINESCROLL        (1 << 6)
#define LC_PRIO(p)           ((p) << 8)
#define TILEMAP(n)           ((TILEMAP_BASE + (n) * 0x4000))
#define TILE(t, pal)         ((t) | ((pal) << 16))
#define T_HFLIP              (1 << 24)
#define T_VFLIP              (1 << 25)
#define T_PRIO               (1 << 26)
#define LINESCROLL(n)        ((LINETAB_BASE + (n) * 0x800))
#define PALETTE              (PALETTE_BASE)
#define RGB555(r, g, b)      (((((r) >> 3) << 10) | (((g) >> 3) << 5) | ((b) >> 3)))
#define SPRITES              (SPRITES_BASE)
#define SA_HFLIP             (1 << 0)
#define SA_VFLIP             (1 << 1)
#define SA_PRIO(p)           (((p) << 2))
#define SA_8BPP              (1 << 5)
#define SA_ON                (1 << 7)
#define PCM                  (APU_BASE)
#define PCM_VOICES           8
#define PCM_S8               0
#define PCM_S16              1
#define PCM_ADPCM            2
#define PCM_NOLOOP           0xFFFFFFFF
#define PCM_STEP(hz)         ((((hz) << 16) / 48000))
#define PSG                  ((APU_BASE + 0x400))
#define PSG_SQUARE           0
#define PSG_TRIANGLE         1
#define PSG_SAW              2
#define PSG_NOISE            3
#define MASTER_VOL           (APU_BASE + 0xF00)
#define IN_P1                (IO_BASE + 0x00)
#define IN_P2                (IO_BASE + 0x04)
#define IN_SYS               (IO_BASE + 0x08)
#define DIPSW                (IO_BASE + 0x0C)
#define IRQ_STATUS           (IO_BASE + 0x10)
#define IRQ_ENABLE           (IO_BASE + 0x14)
#define T0_RELOAD            (IO_BASE + 0x20)
#define T0_CTRL              (IO_BASE + 0x24)
#define T1_RELOAD            (IO_BASE + 0x28)
#define T1_CTRL              (IO_BASE + 0x2C)
#define CYCLE_LO             (IO_BASE + 0x30)
#define CYCLE_HI             (IO_BASE + 0x34)
#define DMA_SRC              (IO_BASE + 0x40)
#define DMA_DST              (IO_BASE + 0x44)
#define DMA_LEN              (IO_BASE + 0x48)
#define DMA_CTRL             (IO_BASE + 0x4C)
#define DEBUG_OUT            (IO_BASE + 0x60)
#define HW_VERSION           (IO_BASE + 0x70)   // 2: pads 3-4, analog inputs, keyboard (1 before); 3: mouse; 4: MIDI; 5: high resolution, interlaced
#define IN_P3                (IO_BASE + 0x80)
#define IN_P4                (IO_BASE + 0x84)
#define ANALOG_P(n)          (IO_BASE + 0x90 + 4 * (n))   // n = 0..3: left X, left Y, right X, right Y (int8)
#define PADDLE_P(n)          (IO_BASE + 0xA0 + 4 * (n))   // paddle 0-255 (7:0), spinner position (31:16)
#define KEY_STATE(k)         (IO_BASE + 0xB0 + 4 * (k))   // k = 0..7: 256 bits, 1 = key down
#define KEY_EVENT            (IO_BASE + 0xD0)   // read: bit 31 valid, 9 down, 8 extended, 7-0 PS/2 code; write: next
#define MOUSE_XY             (IO_BASE + 0xD4)   // mouse position counters: X (15:0), Y (31:16, positive downwards)
#define MOUSE_BTN            (IO_BASE + 0xD8)   // bit 0 left, 1 right, 2 middle; 15-8 wheel counter; 31 mouse seen
#define MIDI_IN              (IO_BASE + 0xDC)   // read: bit 31 byte waiting, 30 bytes lost, 22-16 count, 7-0 oldest byte; write: next
#define MOUSE_LEFT           (1 << 0)
#define MOUSE_RIGHT          (1 << 1)
#define MOUSE_MIDDLE         (1 << 2)
#define IN_UP                (1 << 0)
#define IN_DOWN              (1 << 1)
#define IN_LEFT              (1 << 2)
#define IN_RIGHT             (1 << 3)
#define IN_B(n)              (1 << (3 + (n)))   // n = 1..6
#define IN_START             (1 << 10)
#define IN_COIN              (1 << 11)
#define KEY_A                0x1C
#define KEY_B                0x32
#define KEY_C                0x21
#define KEY_D                0x23
#define KEY_E                0x24
#define KEY_F                0x2B
#define KEY_G                0x34
#define KEY_H                0x33
#define KEY_I                0x43
#define KEY_J                0x3B
#define KEY_K                0x42
#define KEY_L                0x4B
#define KEY_M                0x3A
#define KEY_N                0x31
#define KEY_O                0x44
#define KEY_P                0x4D
#define KEY_Q                0x15
#define KEY_R                0x2D
#define KEY_S                0x1B
#define KEY_T                0x2C
#define KEY_U                0x3C
#define KEY_V                0x2A
#define KEY_W                0x1D
#define KEY_X                0x22
#define KEY_Y                0x35
#define KEY_Z                0x1A
#define KEY_0                0x45
#define KEY_1                0x16
#define KEY_2                0x1E
#define KEY_3                0x26
#define KEY_4                0x25
#define KEY_5                0x2E
#define KEY_6                0x36
#define KEY_7                0x3D
#define KEY_8                0x3E
#define KEY_9                0x46
#define KEY_SPACE            0x29
#define KEY_ENTER            0x5A
#define KEY_ESC              0x76
#define KEY_BACKSPACE        0x66
#define KEY_TAB              0x0D
#define KEY_LSHIFT           0x12
#define KEY_RSHIFT           0x59
#define KEY_LCTRL            0x14
#define KEY_LALT             0x11
#define KEY_F1               0x05
#define KEY_F2               0x06
#define KEY_F3               0x04
#define KEY_F4               0x0C
#define KEY_F5               0x03
#define KEY_F6               0x0B
#define KEY_F7               0x83
#define KEY_F8               0x0A
#define KEY_F9               0x01
#define KEY_F10              0x09
#define KEY_F11              0x78
#define KEY_F12              0x07
#define KEY_KP0              0x70
#define KEY_KP1              0x69
#define KEY_KP2              0x72
#define KEY_KP3              0x7A
#define KEY_KP4              0x6B
#define KEY_KP5              0x73
#define KEY_KP6              0x74
#define KEY_KP7              0x6C
#define KEY_KP8              0x75
#define KEY_KP9              0x7D
#define KEY_UP               0x175
#define KEY_DOWN             0x172
#define KEY_LEFT             0x16B
#define KEY_RIGHT            0x174
#define KEY_INSERT           0x170
#define KEY_DELETE           0x171
#define KEY_HOME             0x16C
#define KEY_END              0x169
#define KEY_PGUP             0x17D
#define KEY_PGDN             0x17A
#define KEY_RCTRL            0x114
#define KEY_RALT             0x111
#define KEY_KPENTER          0x15A
#define IRQ_VBLANK           (1 << 0)
#define IRQ_LINE             (1 << 1)
#define IRQ_TIMER0           (1 << 2)
#define IRQ_TIMER1           (1 << 3)
#define IRQ_DMA              (1 << 4)
#define CPU_HZ               50000000

// fields of the structures of monocore.h: offsets in bytes, to write  sh t1, SPRITE_X(t0)
#define SPRITE_X      0     // 16 bits, as SPRITE_Y and SPRITE_TILE
#define SPRITE_Y      2
#define SPRITE_TILE   4
#define SPRITE_PAL    6     // 8 bits, as SPRITE_ATTR, SPRITE_W and SPRITE_H
#define SPRITE_ATTR   7
#define SPRITE_W      8
#define SPRITE_H      9
#define SPRITE_ZOOMX  12    // 16 bits, as SPRITE_ZOOMY
#define SPRITE_ZOOMY  14
#define SPRITE_SIZE   16
#define PSG_FREQ      0     // 32 bits, in 1/16 Hz
#define PSG_WAVE      4     // 8 bits, as PSG_DUTY, PSG_VOL_L and PSG_VOL_R
#define PSG_DUTY      5
#define PSG_VOL_L     6
#define PSG_VOL_R     7
#define PSG_SIZE      16
#define PCM_START     0     // 32 bits, as PCM_LENGTH, PCM_LOOP and PCM_RATE (step)
#define PCM_LENGTH    4
#define PCM_LOOP      8
#define PCM_RATE      12
#define PCM_VOL_L     16    // 8 bits, as PCM_VOL_R and PCM_FORMAT
#define PCM_VOL_R     17
#define PCM_FORMAT    18
#define PCM_CTRL      20    // 32 bits
#define PCM_SIZE      32

// push ra, s0, s1    saves registers on the stack
// pop  ra, s0, s1    takes them back: the same list, in the same order
// (4 bytes per register, rounded up to 16: the stack pointer stays a multiple of 16)
.macro push regs:vararg
  .set push_n, 0
  .irp r, \regs
    .set push_n, push_n + 4
  .endr
  addi sp, sp, -((push_n + 15) & -16)
  .set push_n, 0
  .irp r, \regs
    sw \r, push_n(sp)
    .set push_n, push_n + 4
  .endr
.endm
.macro pop regs:vararg
  .set push_n, 0
  .irp r, \regs
    lw \r, push_n(sp)
    .set push_n, push_n + 4
  .endr
  addi sp, sp, (push_n + 15) & -16
.endm
