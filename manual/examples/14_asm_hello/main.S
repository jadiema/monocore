// Chapter 14: BONJOUR, in assembly
    .globl main
main:
    call init               // init();

    li   a0, 0              // background(0, 0, 120);
    li   a1, 0
    li   a2, 120
    call background

    li   a0, 15             // print(15, 14, message);
    li   a1, 14
    la   a2, message
    call print

forever:
    call wait_frame         // for (;;) wait_frame();
    j    forever

    .data
message:
    .asciz "BONJOUR !"
