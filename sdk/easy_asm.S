// MONOCORE-1 "easy": show_regs, for assembly programs (see easy.inc).
// easy_show_regs(a0 = row) is called by the show_regs macro, which has saved ra and a0 at 12(sp)
// and 8(sp). Everything is saved in a table, printed, then taken back: no register changes.
#define CELL_WIDTH 13

    .text
    .globl easy_show_regs
easy_show_regs:
    addi sp, sp, -144           // 0-127: x0 to x31; 128: row
    sw a0, 128(sp)
    .irp n, 3,4,5,6,7,8,9,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31
    sw x\n, 4*\n(sp)
    .endr
    sw ra, 0(sp)                // x0 is always 0: its place holds pc (here, just after the call)
    lw t0, 144+12(sp)
    sw t0, 4*1(sp)              // ra and a0 before the macro
    lw t0, 144+8(sp)
    sw t0, 4*10(sp)
    addi t0, sp, 144+16
    sw t0, 4*2(sp)              // sp before the macro

    li s0, 0                    // cell number: 11 rows, 3 columns
1:  slli t0, s0, 2
    add t0, sp, t0
    lw s2, 0(t0)                // value
    li t1, 11
    rem s3, s0, t1
    lw t2, 128(sp)
    add s3, s3, t2              // row
    div s4, s0, t1
    li t2, CELL_WIDTH
    mul s4, s4, t2
    addi s4, s4, 1              // column
    slli t0, s0, 2
    la a2, names
    add a2, a2, t0
    mv a0, s4
    mv a1, s3
    li a3, 2
    call print_ink              // name, in cyan
    // value: 8 hexadecimal digits, from the last one to the first
    addi t0, sp, 132
    sb zero, 8(t0)
    li t1, 7
2:  andi t2, s2, 15
    srli s2, s2, 4
    li t3, 10
    addi t4, t2, '0'
    blt t2, t3, 3f
    addi t4, t2, 'A' - 10
3:  add t5, t0, t1
    sb t4, 0(t5)
    addi t1, t1, -1
    bgez t1, 2b
    addi a0, s4, 4
    mv a1, s3
    mv a2, t0
    li a3, 0
    call print_ink
    addi s0, s0, 1
    li t0, 32
    blt s0, t0, 1b

    lw ra, 0(sp)
    .irp n, 3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31
    lw x\n, 4*\n(sp)
    .endr
    addi sp, sp, 144
    ret

    .section .rodata
names:                          // 4 bytes each, in the order of the numbers x0 to x31
    .asciz "pc ", "ra ", "sp ", "gp ", "tp ", "t0 ", "t1 ", "t2 ", "s0 ", "s1 ", "a0 "
    .asciz "a1 ", "a2 ", "a3 ", "a4 ", "a5 ", "a6 ", "a7 ", "s2 ", "s3 ", "s4 ", "s5 "
    .asciz "s6 ", "s7 ", "s8 ", "s9 ", "s10", "s11", "t3 ", "t4 ", "t5 ", "t6 "
