// Chapter 14: the guided tour, a program made to be run step by step
// s0: the coins. Its value after each line is given in the comments.
    .globl main
main:
    call init

numbers:
    li   s0, 3              // 3 coins in the purse
    li   s1, 5              // 5 coins found
    add  s0, s0, s1         // s0 = 8
    addi s0, s0, -1         // one is lost: s0 = 7

bits:
    slli t0, s0, 1          // one shift to the left: t0 = 14, twice 7
    andi t1, s0, 1          // keeps the last bit: t1 = 1, 7 is odd

decision:
    li   t0, 5              // if (coins >= 5) coins = coins + 10;
    blt  s0, t0, poor       // less than 5: skip the next line
    addi s0, s0, 10         // s0 = 17
poor:

    li   s2, 3              // three turns
turn:
    addi s0, s0, 2          // 2 coins at each turn: 19, 21, 23
    addi s2, s2, -1         // one turn less to do
    bnez s2, turn           // again while s2 is not 0

memory:
    la   t0, purse          // t0: address of the variable
    sw   s0, 0(t0)          // purse = coins;
    lw   t1, 0(t0)          // read it back: t1 = 23
    la   t2, word_points
    lbu  t3, 0(t2)          // the first letter of the text

function:
    mv   a0, s0             // show_points(coins);
    call show_points

ready:
    li   a0, 6              // print(6, 18, help);
    li   a1, 18
    la   a2, help
    call print
play:
    call wait_frame
    li   a0, 1              // if (!pressed(1, PAD_B1)) goto play;
    li   a1, PAD_B1
    call pressed
    beqz a0, play
    addi s0, s0, 1          // one more coin
    la   t0, purse
    sw   s0, 0(t0)
    mv   a0, s0
    call show_points
    j    play

// shows the points: 10 for each coin (a0: number of coins)
show_points:
    push ra, s0             // s0 belongs to the caller: keep it
    li   s0, 10
    mul  s0, s0, a0         // here, s0 is the number of points

    li   a0, 12             // print(12, 12, word_points);
    li   a1, 12
    la   a2, word_points
    call print
    li   a0, 20             // print_num(20, 12, points, 5, 1);
    li   a1, 12
    mv   a2, s0
    li   a3, 5
    li   a4, 1
    call print_num

    pop  ra, s0             // s0 is the number of coins again
    ret

    .data
purse:
    .word 0
word_points:
    .asciz "POINTS"
help:
    .asciz "BOUTON 1 : UNE PIÈCE DE PLUS"
