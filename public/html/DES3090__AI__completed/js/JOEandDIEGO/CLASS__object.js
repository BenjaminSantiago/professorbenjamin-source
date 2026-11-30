        //class for thiiii i i i i i n g s! ! ! 
        //this is kinda dumb but will kinda encompass everything
        //"types" should extend or whatever
        class object
        {
            constructor(x, y, w, h, fill, type)
            {
                this.x              = x;
                this.y              = y;
                this.w              = w;
                this.h              = h;
                this.fill           = fill;
                this.type           = type;
                this.movingLEFT     = false;
                this.movingRIGHT    = false;
                this.JUMPING        = false;
                this.jump_height    = this.h * 2;
                this.base_jumpSPEED = this.h * 0.38;
                this.jumpSPEED      = 0;
            }

            draw()
            {
                c.beginPath();
                c.fillStyle = this.fill;
                c.rect(this.x, this.y, this.w, this.h);
                c.fill(); 
            }
        }

        class player extends object
        {
            static FALLING = 0;
            static MOVING  = 1;
            static JUMPING = 2;
            static CRUSHED = 3;
            static IDLE    = 4;

            //moving directions
            static LEFT    = false;
            static RIGHT   = true;

            constructor(x, y, w, h, type, sprites)
            {
                super();
                //from the constructor 
                this.x                = x;
                this.y                = y;
                this.w                = w;
                this.h                = h;
                this.type             = type;
                this.sprites          = sprites;

                //default settings 
                //--> current walk cycle counter index
                this.walk_cycle__curr = 0;
                //--> max counter 
                this.walk_cycle__max  = 3;
                //--> frame for walking (only 2)
                this.walk             = false;
                
                //jump numbers
                this.jump_height    = this.h * 2;
                this.base_jumpSPEED = this.h * 0.38;
                this.jump__start__y = 0;
                this.jumpSPEED      = 0;
                this.direction      = player.RIGHT;
                this.status         = player.FALLING;

                this.BUTTONjump   = false;
                this.BUTTONright    = false;
                this.BUTTONleft     = false;
                
                this.SAFE__L        = true;
                this.SAFE__R        = true;
                this.SAFE__U        = true;
                this.SAFE__D        = true;
                this.headHitTarget  = null;

            }

            draw_sprite()
            {
                if(this.status == player.JUMPING)
                {
                    if(this.direction == player.LEFT)
                    {
                        c.drawImage(this.sprites[5], this.x, this.y);

                    }else
                    {
                        c.drawImage(this.sprites[6], this.x, this.y);

                    }
                }
                
                if(this.status == player.IDLE || this.status == player.FALLING)
                {
                    c.drawImage(this.sprites[0], this.x, this.y);
                }
                
                if(this.status == player.MOVING && this.direction == player.LEFT)
                {
                    if(this.walk_cycle__curr < this.walk_cycle__max)
                    {
                        this.walk_cycle__curr++;
                    }else
                    {
                        this.walk = !this.walk;
                        this.walk_cycle__curr = 0;
                    }

                    if(this.walk == false)
                    {
                        c.drawImage(this.sprites[1], this.x, this.y);

                    }else
                    {
                        c.drawImage(this.sprites[2], this.x, this.y);

                    }
                }
                
                if (this.status == player.MOVING && this.direction == player.RIGHT)
                {
                    if(this.walk_cycle__curr < this.walk_cycle__max)
                    {
                        this.walk_cycle__curr++;
                    }else
                    {
                        this.walk = !this.walk;
                        this.walk_cycle__curr = 0;
                    }

                    if(this.walk == false)
                    {
                        c.drawImage(this.sprites[3], this.x, this.y);

                    }else
                    {
                        c.drawImage(this.sprites[4], this.x, this.y);

                    }                
                }
                
                if(this.status == player.CRUSHED)
                {
                    c.drawImage(this.sprites[7], this.x, this.y);
                }
            }
        }
