    class card
    {
        constructor(x, y, img_front)
        {
            this.x            = x;
            this.y            = y;
            this.img_w        = 750;
            this.img_h        = 1050;
            this.scale_factor = .25;
            this.w            = this.img_w * this.scale_factor;
            this.h            = this.img_h * this.scale_factor;
            this.img          = img_front;
            this.value        = 69;
            this.suite        = "farts";
            this.SHOWING      = false;   
            this.flipCOMPLETE = false;                        //<-- assume starting with back 
        }

        draw()
        {
            if(this.SHOWING)
            {
                c.drawImage(this.img, this.x - (this.w/2), this.y, this.w, this.h);
            }else
            {
                c.drawImage(card_back, this.x - (this.w/2), this.y, this.w, this.h);
            }
                
        }

        move(tx, ty, afterFUNC)
        {
            const dx = tx - this.x;
            const dy = ty - this.y;

            if(Math.abs(dx) > 1 || Math.abs(dy) > 1)
            {
                this.x += dx/move_divider;
                this.y += dy/move_divider;
            }else
            {
                afterFUNC();
            }
        }

        //change whether card is showing or not
        flip()
        {
            if(this.w > 3 && !this.SHOWING)
            {
                this.w -= this.w/rot_divider;
            }else
            {
                if(!this.SHOWING){ this.SHOWING = true; }

                if(this.w + this.w/rot_divider < (this.img_w * this.scale_factor))
                {
                    this.w += this.w/rot_divider;
                }else
                {
                    this.w = this.img_w * this.scale_factor;
                    this.flipCOMPLETE = true;
                }
            }
        }
    }