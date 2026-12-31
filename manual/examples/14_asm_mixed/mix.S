// int mix(int a, int b, int amount): from a (amount 0) to b (amount 256)
    .globl mix
mix:
    sub  a1, a1, a0         // b - a
    mul  a1, a1, a2         // times amount
    srai a1, a1, 8          // divided by 256
    add  a0, a0, a1         // plus a: the result goes back in a0
    ret
