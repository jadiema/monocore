// Chapter 15: CASSE-BRIQUES, a complete game in assembly
#define BALL         (blocks + 0)     // pictures
#define BRICK        (blocks + 1)     // three colours: 1, 2, 3
#define PADDLE       (paddle + 0)

#define BALL_SPRITE    0              // sprites
#define PADDLE_SPRITE  1
#define FIRST_BRICK    2

#define COLUMNS      18
#define ROWS         3
#define BRICKS       (COLUMNS * ROWS)
#define PADDLE_Y     212
#define PADDLE_SPEED 4

// The state of the game stays in the s registers, which easy does not change:
//   s0 ball x    s1 ball y    s2 speed in x    s3 speed in y
//   s4 paddle x  s5 bricks left  s6 score      s7 lives

    .globl main
main:
    call init
    li   a0, 10
    li   a1, 10
    li   a2, 40
    call background

// ------------------------- title
title:
    li   a0, 13
    li   a1, 14
    la   a2, text_title
    li   a3, 1
    call print_ink
    li   a0, 11
    li   a1, 17
    la   a2, text_start
    call print
wait_start:
    call wait_frame
    li   a0, 1
    li   a1, PAD_START
    call pressed
    beqz a0, wait_start

    call cls
    li   s6, 0
    li   s7, 3
    li   s4, 144
new_wall:
    call build_wall
new_ball:
    li   s0, 152
    li   s1, 120
    li   s2, 1
    li   s3, 2
    call show_score

// ------------------------- one turn = one frame
play_loop:
    call wait_frame
    call move_paddle
    call move_ball
    call hit_paddle
    call hit_bricks

    li   a0, BALL_SPRITE
    mv   a1, s0
    mv   a2, s1
    li   a3, BALL
    call sprite
    li   a0, PADDLE_SPRITE
    mv   a1, s4
    li   a2, PADDLE_Y
    li   a3, PADDLE
    call sprite

    beqz s5, new_wall               // no brick left: another wall
    li   t0, 240
    blt  s1, t0, play_loop          // the ball is still on the screen

    // ball lost
    li   a0, 1
    li   a1, 150
    call noise
    li   s8, 30                     // half a second
lost_wait:
    call wait_frame
    addi s8, s8, -1
    bnez s8, lost_wait
    li   a0, 1
    call quiet
    addi s7, s7, -1
    bnez s7, new_ball
    call show_score
    li   a0, 14
    li   a1, 12
    la   a2, text_over
    li   a3, 4
    call print_ink
    j    title

// ------------------------- paddle: left and right, from 0 to 288
move_paddle:
    push ra
    li   a0, 1
    li   a1, PAD_LEFT
    call held
    beqz a0, 1f
    addi s4, s4, -PADDLE_SPEED
    bgez s4, 1f
    li   s4, 0
1:  li   a0, 1
    li   a1, PAD_RIGHT
    call held
    beqz a0, 2f
    addi s4, s4, PADDLE_SPEED
    li   t0, 288
    ble  s4, t0, 2f
    mv   s4, t0
2:  pop  ra
    ret

// ------------------------- ball: moves, bounces on three edges
move_ball:
    push ra
    add  s0, s0, s2
    add  s1, s1, s3
    li   t0, 304
    bltz s0, 1f                     // left edge
    ble  s0, t0, 2f                 // not at the right edge
1:  neg  s2, s2
    add  s0, s0, s2
2:  li   t0, 16
    bge  s1, t0, 3f                 // not at the top (the score is above)
    neg  s3, s3
    add  s1, s1, s3
3:  li   a0, 0
    call quiet                      // ends the bip of the frame before
    pop  ra
    ret

// ------------------------- paddle: the ball goes up again
hit_paddle:
    push ra
    bltz s3, 1f                     // already going up
    li   a0, BALL_SPRITE
    li   a1, PADDLE_SPRITE
    call collide
    beqz a0, 1f
    neg  s3, s3
    addi t0, s0, 8                  // middle of the ball - middle of the paddle...
    addi t1, s4, 16
    sub  t0, t0, t1
    srai s2, t0, 3                  // ...divided by 8: sideways speed, from -3 to 3
    li   a0, 0
    li   a1, NOTE_C4
    li   a2, 120
    call tone
1:  pop  ra
    ret

// ------------------------- bricks: at most one per frame
hit_bricks:
    push ra, s8
    li   s8, FIRST_BRICK            // s8: sprite of the brick
1:  li   a0, BALL_SPRITE
    mv   a1, s8
    call collide
    bnez a0, 2f
    addi s8, s8, 1
    li   t0, FIRST_BRICK + BRICKS
    blt  s8, t0, 1b
    j    3f                         // no brick touched
2:  mv   a0, s8
    call hide_sprite                // a hidden sprite touches nothing any more
    neg  s3, s3
    addi s5, s5, -1
    addi s6, s6, 10
    li   a0, 0
    li   a1, NOTE_C5
    li   a2, 120
    call tone
    call show_score
3:  pop  ra, s8
    ret

// ------------------------- wall: one brick per digit of the table
build_wall:
    push ra, s8, s9
    li   s5, 0
    li   s8, 0                      // s8: number of the brick, from 0 to BRICKS - 1
    la   s9, wall                   // s9: address of its digit
1:  lbu  t0, 0(s9)                  // the character: '1', '2', '3' or '.'
    addi a0, s8, FIRST_BRICK
    li   t1, '.'
    beq  t0, t1, 2f
    li   t1, COLUMNS
    rem  a1, s8, t1                 // column = number % COLUMNS
    slli a1, a1, 4                  // times 16 pixels
    addi a1, a1, 16
    div  a2, s8, t1                 // row = number / COLUMNS
    slli a2, a2, 4
    addi a2, a2, 40
    addi a3, t0, BRICK - '1'        // '1' gives the first colour
    call sprite
    addi s5, s5, 1
    j    3f
2:  call hide_sprite                // '.' : no brick
3:  addi s8, s8, 1
    addi s9, s9, 1
    li   t0, BRICKS
    blt  s8, t0, 1b
    pop  ra, s8, s9
    ret

// ------------------------- score and lives, on the first row
show_score:
    push ra
    li   a0, 1
    li   a1, 0
    la   a2, text_score
    call print
    li   a0, 7
    li   a1, 0
    mv   a2, s6
    li   a3, 5
    li   a4, 1
    call print_num
    li   a0, 38
    li   a1, 0
    mv   a2, s7
    li   a3, 1
    li   a4, 1
    call print_num
    pop  ra
    ret

// ------------------------- data: constant, it stays in the ROM
    .section .rodata
wall:                               // ROWS lines of COLUMNS characters: draw your own!
    .ascii "111111111111111111"
    .ascii "22222.222222.22222"
    .ascii "333..3333333..333."
text_title:  .asciz "CASSE-BRIQUES"
text_start:  .asciz "APPUYEZ SUR START"
text_over:   .asciz "PARTIE FINIE"
text_score:  .asciz "SCORE                          VIES"
