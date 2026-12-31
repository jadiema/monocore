#!/usr/bin/env python3
"""Makes the assembly versions of the SDK headers: sdk/monocore.inc and sdk/easy.inc.

usage: python3 sdk/tools/asm_inc.py          (after any change to monocore.h or easy.h)
       python3 sdk/tools/asm_inc.py --check  (only checks that the two files are up to date)

Every #define of the C headers keeps its name; a register becomes its address (REG32(x) -> x),
and the C types and suffixes are removed, because the assembler only knows plain numbers.
"""
import os, re, sys

SDK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {'REG32', 'REG16', 'REG8', 'KEY_INDEX'}      # C only

def defines(header):
    out = []
    for ln in open(os.path.join(SDK, header), encoding='utf-8'):
        m = re.match(r'#define\s+(\w+)(\([\w, ]*\))?\s+(.*)', ln.rstrip('\n'))
        if not m or m.group(1) in SKIP: continue
        name, args, value = m.group(1), m.group(2) or '', m.group(3)
        value, _, comment = value.partition('//')
        value = re.sub(r'\b(0[xX][0-9A-Fa-f]+|\d+)[uU]\b', r'\1', value.strip())
        value = re.sub(r'\bREG(32|16|8)\(', '(', value)
        value = re.sub(r'\((volatile |const )*\w+_t( \*)?\)', '', value)      # casts
        out.append('#define %-20s %s%s' % (name + args, value, '   // ' + comment.strip() if comment else ''))
    return out

HEAD = '// Made by sdk/tools/asm_inc.py from %s (generated file, do not edit).\n'

MONOCORE = HEAD % 'monocore.h' + '''// MONOCORE-1 hardware for assembly programs: the names of monocore.h. A register is its address:
//     li t0, BG_COLOR
//     li t1, 4095
//     sw t1, 0(t0)
#pragma once

%s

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
  .irp r, \\regs
    .set push_n, push_n + 4
  .endr
  addi sp, sp, -((push_n + 15) & -16)
  .set push_n, 0
  .irp r, \\regs
    sw \\r, push_n(sp)
    .set push_n, push_n + 4
  .endr
.endm
.macro pop regs:vararg
  .set push_n, 0
  .irp r, \\regs
    lw \\r, push_n(sp)
    .set push_n, push_n + 4
  .endr
  addi sp, sp, (push_n + 15) & -16
.endm
'''

EASY = HEAD % 'easy.h' + '''// The "easy" library for assembly programs. All the functions of easy.h are called in the same way:
// parameters in a0, a1, a2... in the order of easy.h, then  call name ; the result comes back in a0.
// A map or a sound of project.txt is given by its address:  la a1, boom
// build.py includes this file in every assembly source: there is nothing to write.
#pragma once
#include "monocore.inc"

%s

// show_regs row    shows the 31 registers and pc in hexadecimal, on 11 rows of text from this one.
// No register changes: it can be put anywhere in a program to see what happens (easy_asm.S).
.macro show_regs row
  addi sp, sp, -16
  sw ra, 12(sp)
  sw a0, 8(sp)
  li a0, \\row
  call easy_show_regs
  lw a0, 8(sp)
  lw ra, 12(sp)
  addi sp, sp, 16
.endm
'''

ok = True
for name, text in (('monocore.inc', MONOCORE % '\n'.join(defines('monocore.h'))),
                   ('easy.inc', EASY % '\n'.join(defines('easy.h')))):
    path = os.path.join(SDK, name)
    if '--check' in sys.argv:
        if not os.path.exists(path) or open(path, encoding='utf-8').read() != text:
            print(name + ' is not up to date: run sdk/tools/asm_inc.py'); ok = False
    else:
        open(path, 'w', encoding='utf-8', newline='\n').write(text)
        print('written: ' + path)
sys.exit(0 if ok else 1)
