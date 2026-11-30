class letterFALLING
{
    static DYING    = 0;
    static preDEATH = 4;
    static FALLING  = 1;
    static STILL    = 2;
    static BABY     = 3;
    constructor(x, y, letter, letter_num, w, h)
    {
        this.x          = x;
        this.y          = y;
        this.letter     = letter;
        this.letter_num = letter_num;
        this.status     = letterFALLING.FALLING;
        this.lifeMAX    = 200;
        this.life       = this.lifeMAX;
        this.w          = w;
        this.h          = h;
    }

    draw()
    {
        c.drawImage(letter_img[this.letter_num], this.x, this.y, this.w, this.h);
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