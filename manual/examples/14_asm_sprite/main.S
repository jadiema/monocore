// Chapter 14: the joypad moves a ship; variables in memory, a function
#define SHIP   (sheet + 0)
#define STAR   (sheet + 1)
#define SPEED  2

    .globl main
main:
    call init
    li   s0, 152            // s0: x of the ship
    li   s1, 120            // s1: y of the ship

forever:
    call wait_frame

    li   a0, 1              // if (held(1, PAD_LEFT)) x = x - SPEED;
    li   a1, PAD_LEFT
    call held
    beqz a0, not_left       // 0: the button is up, skip the next line
    addi s0, s0, -SPEED
not_left:
    li   a0, 1
    li   a1, PAD_RIGHT
    call held
    beqz a0, not_right
    addi s0, s0, SPEED
not_right:
    li   a0, 1
    li   a1, PAD_UP
    call held
    beqz a0, not_up
    addi s1, s1, -SPEED
not_up:
    li   a0, 1
    li   a1, PAD_DOWN
    call held
    beqz a0, not_down
    addi s1, s1, SPEED
not_down:

    li   a0, 1              // if (pressed(1, PAD_B1)) count_press();
    li   a1, PAD_B1
    call pressed
    beqz a0, not_b1
    call count_press
not_b1:

    li   a0, 0              // sprite(0, x, y, SHIP);
    mv   a1, s0
    mv   a2, s1
    li   a3, SHIP
    call sprite
    j    forever

// adds 1 to the variable "presses", shows it, and puts a star on the ship
count_press:
    push ra                 // this function calls others: keep the way back

    la   t0, presses        // presses = presses + 1;
    lw   t1, 0(t0)
    addi t1, t1, 1
    sw   t1, 0(t0)

    li   a0, 2              // print_num(2, 1, presses, 4, 1);
    li   a1, 1
    mv   a2, t1
    li   a3, 4
    li   a4, 1
    call print_num

    li   a0, 1              // sprite(1, x, y, STAR);
    mv   a1, s0
    mv   a2, s1
    li   a3, STAR
    call sprite

    pop  ra
    ret

    .data
presses:
    .word 0                 // a variable: 32 bits, 0 at the start
