// Chapter 14: a loop, a sum, and the registers shown on the screen
    .globl main
main:
    call init

    li   s0, 0              // s0: the sum
    li   s1, 1              // s1: the number to add, from 1 to 10
    li   t0, 10
again:
    add  s0, s0, s1         // sum = sum + number
    addi s1, s1, 1          // number = number + 1
    ble  s1, t0, again      // while number <= 10

    li   a0, 1              // print(1, 3, text);
    li   a1, 3
    la   a2, text
    call print
    li   a0, 21             // print_num(21, 3, sum, 3, 1);
    li   a1, 3
    mv   a2, s0
    li   a3, 3
    li   a4, 1
    call print_num

    show_regs 8             // all the registers, from row 8

forever:
    call wait_frame
    j    forever

    .data
text:
    .asciz "SOMME DE 1 À 10 ="
