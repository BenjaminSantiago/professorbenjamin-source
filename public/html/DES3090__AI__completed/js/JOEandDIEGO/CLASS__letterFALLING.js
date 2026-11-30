class letterFALLING
{
    static DYING    = 0;
    static preDEATH = 4;
    static FALLING  = 1;
    static STILL    = 2;
    static BABY     = 3;
    static FAST_FADE = 18;
    static SLOW_FADE = 120;
    static LAND_HOLD = 45;
    constructor(x, y, letter, letter_num, w, h)
    {
        this.x          = x;
        this.y          = y;
        this.letter     = letter;
        this.letter_num = letter_num;
        this.status     = letterFALLING.FALLING;
        this.lifeMAX    = letterFALLING.SLOW_FADE;
        this.life       = this.lifeMAX;
        this.w          = w;
        this.h          = h;
        this.under_hits = 0;
        this.land_hold  = letterFALLING.LAND_HOLD;
    }

    begin__DYING(fade_length)
    {
        this.status = letterFALLING.DYING;
        this.lifeMAX = fade_length;
        this.life = fade_length;
    }

    draw()
    {
        draw__TINTEDletter(this.letter_num, this.x, this.y, this.w, this.h, this.tint);
        //no images
        /*
        c.beginPath();
        c.font      = "190px serif";
        c.fillStyle = "#000000";
        c.fillText(this.letter, this.x, this.y);
        c.fill();
        */
    }
}
