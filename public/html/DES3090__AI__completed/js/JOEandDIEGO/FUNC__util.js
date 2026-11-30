   function load__sprites(path, array)
        {
            array.push(new Image());
            array[array.length - 1].src = path + "IDLE.png";

            array.push(new Image());
            array[array.length - 1].src = path + "L__WALK0.png";

            array.push(new Image());
            array[array.length - 1].src = path + "L__WALK1.png";

            array.push(new Image());
            array[array.length - 1].src = path + "R__WALK0.png";

            array.push(new Image());
            array[array.length - 1].src = path + "R__WALK1.png";

            array.push(new Image());
            array[array.length - 1].src = path + "L__JUMP.png";

            array.push(new Image());
            array[array.length - 1].src = path + "R__JUMP.png";

            array.push(new Image());
            array[array.length - 1].src = path + "CRUSHED.png";
        }