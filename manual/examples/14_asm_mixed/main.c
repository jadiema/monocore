#include "easy.h"

// written in assembly, in mix.S
int mix(int a, int b, int amount);

int main(void) {
  init();
  print(4, 14, "FONDU CALCULÉ EN ASSEMBLEUR");
  for (;;) {
    wait_frame();
    int amount = frame_count % 512;               // 0 to 255, then back to 0
    if (amount > 255) amount = 511 - amount;
    background(mix(0, 200, amount), mix(20, 60, amount), mix(120, 0, amount));
  }
}
