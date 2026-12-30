#include "easy.h"

int main(void) {
  init();                       // shows the first map, hills.png, on layer 1
  load_layer(2, mountains);     // behind the hills
  load_layer(3, sky);           // at the very back
  print_ink(2, 1, "GAUCHE / DROITE : VITESSE", 1);

  int camera = 0;               // distance travelled, in pixels
  int speed = 2;
  int y = 100;

  for (;;) {
    wait_frame();
    if (pressed(1, PAD_RIGHT) && speed < 6)  speed++;
    if (pressed(1, PAD_LEFT)  && speed > -6) speed--;
    if (held(1, PAD_UP)   && y > 20)  y -= 2;
    if (held(1, PAD_DOWN) && y < 160) y += 2;

    camera = camera + speed;
    scroll_layer(1, camera, 0);         // near: full speed
    scroll_layer(2, camera / 3, 0);     // far: three times slower
    scroll_layer(3, camera / 8, 0);     // very far: eight times slower

    flip_sprite(0, speed < 0, 0);       // going backwards: the ship turns round
    sprite(0, 152, y, sheet);
  }
}
