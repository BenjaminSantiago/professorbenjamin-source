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
            this.angle        = 0;
            this.dealANIMATING = false;
            this.SHOWING      = false;   
            this.flipCOMPLETE = false;                        //<-- assume starting with back 
        }

        draw()
        {
            const draw_img = this.SHOWING ? this.img : card_back;

            c.save();
            c.shadowColor = "rgba(0, 0, 0, 0.38)";
            c.shadowBlur = 12;
            c.shadowOffsetX = 0;
            c.shadowOffsetY = 7;
            c.translate(this.x, this.y + (this.h / 2));
            c.rotate(this.angle);
            c.drawImage(draw_img, -(this.w/2), -(this.h/2), this.w, this.h);
            c.restore();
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
