#include "easy.h"

int main(void) {
  init();                    // loads sheet.png and shows the map landscape.png
  print_ink(2, 1, "GAUCHE / DROITE : VITESSE", 1);

  int camera = 0;            // screen position in the map, in pixels
  int speed = 1;
  int y = 100;

  for (;;) {
    wait_frame();
    if (pressed(1, PAD_RIGHT) && speed < 6)  speed++;
    if (pressed(1, PAD_LEFT)  && speed > -6) speed--;
    if (held(1, PAD_UP)   && y > 20)  y -= 2;
    if (held(1, PAD_DOWN) && y < 160) y += 2;

    camera = camera + speed;
    scroll_layer(1, camera, 0);    // the map is 1024 pixels wide and wraps around

    flip_sprite(0, speed < 0, 0);         // going backwards: the ship turns round
    sprite(0, 152, y, 0);
    print(2, 28, "VITESSE :");
    print_num(12, 28, speed, 2, 2);
  }
}
