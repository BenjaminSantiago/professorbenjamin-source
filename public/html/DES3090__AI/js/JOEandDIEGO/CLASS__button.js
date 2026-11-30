

class button
{
    constructor(x, y, w, h, img__OFF, img__ON)
    {
        this.x        = x;
        this.y        = y;
        this.w        = w;
        this.h        = h;
        this.img__ON  = img__ON;
        this.img__OFF = img__OFF;
        this.clicked  = false;
    }

    draw()
    {
        if(this.check__PRESSED(mouse_x, mouse_y))
        {
            c.drawImage(this.img__ON, this.x, this.y, this.w, this.h);
        }else
        {
            c.drawImage(this.img__OFF, this.x, this.y, this.w, this.h);
        }

        /* NON IMAGE BUTTONS */
        /*
        c.beginPath();
        c.fillStyle = this.fill;
        c.rect(this.x, this.y, this.w, this.h);
        c.fill();

        if(this.arrow)
        {
            c.beginPath();
            c.fillStyle = this.fill;
            c.moveTo(this.x + this.w, this.y);
            c.lineTo(this.x + this.w + 50, this.y + (this.h/2));
            c.lineTo(this.x + this.w, this.y + this.h);
            c.fill();
        }

        if (this.label != "")
        {
            c.beginPath();
            c.font = "50px serif";
            c.fillStyle = "#000000";
            c.fillText(this.label, this.x + 20, this.y + 50);
            c.fill();
        }
        */

    }
    

    set__BUTTONfunction(function_to_set)
    {
        this.buttonFUNC = function_to_set;
    }


    check__PRESSED(mouse_x, mouse_y)
    {
        if(
            mouse_x > this.x &&
            mouse_x <= this.x + this.w &&
            mouse_y > this.y &&
            mouse_y <= this.y + this.h
        )
        {
            return true;
        }else 
        {
            return false;
        }
    }
}