// Made by sdk/tools/asm_inc.py from easy.h (generated file, do not edit).
// The "easy" library for assembly programs. All the functions of easy.h are called in the same way:
// parameters in a0, a1, a2... in the order of easy.h, then  call name ; the result comes back in a0.
// A map or a sound of project.txt is given by its address:  la a1, boom
// build.py includes this file in every assembly source: there is nothing to write.
#pragma once
#include "monocore.inc"

#define PAD_UP               IN_UP
#define PAD_DOWN             IN_DOWN
#define PAD_LEFT             IN_LEFT
#define PAD_RIGHT            IN_RIGHT
#define PAD_B1               IN_B(1)
#define PAD_B2               IN_B(2)
#define PAD_B3               IN_B(3)
#define PAD_B4               IN_B(4)
#define PAD_B5               IN_B(5)
#define PAD_B6               IN_B(6)
#define PAD_START            IN_START
#define PAD_COIN             IN_COIN
#define NOTE_C2              65
#define NOTE_CS2             69
#define NOTE_Db2             69
#define NOTE_D2              73
#define NOTE_DS2             78
#define NOTE_Eb2             78
#define NOTE_E2              82
#define NOTE_F2              87
#define NOTE_FS2             92
#define NOTE_Gb2             92
#define NOTE_G2              98
#define NOTE_GS2             104
#define NOTE_Ab2             104
#define NOTE_A2              110
#define NOTE_AS2             117
#define NOTE_Bb2             117
#define NOTE_B2              123
#define NOTE_C3              131
#define NOTE_CS3             139
#define NOTE_Db3             139
#define NOTE_D3              147
#define NOTE_DS3             156
#define NOTE_Eb3             156
#define NOTE_E3              165
#define NOTE_F3              175
#define NOTE_FS3             185
#define NOTE_Gb3             185
#define NOTE_G3              196
#define NOTE_GS3             208
#define NOTE_Ab3             208
#define NOTE_A3              220
#define NOTE_AS3             233
#define NOTE_Bb3             233
#define NOTE_B3              247
#define NOTE_C4              262
#define NOTE_CS4             277
#define NOTE_Db4             277
#define NOTE_D4              294
#define NOTE_DS4             311
#define NOTE_Eb4             311
#define NOTE_E4              330
#define NOTE_F4              349
#define NOTE_FS4             370
#define NOTE_Gb4             370
#define NOTE_G4              392
#define NOTE_GS4             415
#define NOTE_Ab4             415
#define NOTE_A4              440
#define NOTE_AS4             466
#define NOTE_Bb4             466
#define NOTE_B4              494
#define NOTE_C5              523
#define NOTE_CS5             554
#define NOTE_Db5             554
#define NOTE_D5              587
#define NOTE_DS5             622
#define NOTE_Eb5             622
#define NOTE_E5              659
#define NOTE_F5              698
#define NOTE_FS5             740
#define NOTE_Gb5             740
#define NOTE_G5              784
#define NOTE_GS5             831
#define NOTE_Ab5             831
#define NOTE_A5              880
#define NOTE_AS5             932
#define NOTE_Bb5             932
#define NOTE_B5              988
#define NOTE_C6              1047
#define NOTE_CS6             1109
#define NOTE_Db6             1109
#define NOTE_D6              1175
#define NOTE_DS6             1245
#define NOTE_Eb6             1245
#define NOTE_E6              1319
#define NOTE_F6              1397
#define NOTE_FS6             1480
#define NOTE_Gb6             1480
#define NOTE_G6              1568
#define NOTE_GS6             1661
#define NOTE_Ab6             1661
#define NOTE_A6              1760
#define NOTE_AS6             1865
#define NOTE_Bb6             1865
#define NOTE_B6              1976
#define NOTE_C7              2093
#define NOTE_CS7             2217
#define NOTE_Db7             2217
#define NOTE_D7              2349
#define NOTE_DS7             2489
#define NOTE_Eb7             2489
#define NOTE_E7              2637
#define NOTE_F7              2794
#define NOTE_FS7             2960
#define NOTE_Gb7             2960
#define NOTE_G7              3136
#define NOTE_GS7             3322
#define NOTE_Ab7             3322
#define NOTE_A7              3520
#define NOTE_AS7             3729
#define NOTE_Bb7             3729
#define NOTE_B7              3951

// show_regs row    shows the 31 registers and pc in hexadecimal, on 11 rows of text from this one.
// No register changes: it can be put anywhere in a program to see what happens (easy_asm.S).
.macro show_regs row
  addi sp, sp, -16
  sw ra, 12(sp)
  sw a0, 8(sp)
  li a0, \row
  call easy_show_regs
  lw a0, 8(sp)
  lw ra, 12(sp)
  addi sp, sp, 16
.endm
