function mode__TITLE()
{   
    //draw bg rect
    c.fillStyle = palette.BLUE_1;
    c.fillRect(0, 0, canvas.width, canvas.height);

    // show title
    //just size by scale factor
    const sf = 0.4;
    const w  = 1568;
    const h  = 170;

    c.drawImage(titleIMG, 
        canvas.width/2 - (w*sf)/2, 
        canvas.height/2 - (h*sf)/2 - 150,
        w*sf, 
        h*sf);
    
    //button
    start.draw();
}

function mode__STORY()
{
    c.drawImage(text_story, 0, 0);
    //arrow (button)
    story_to_player.draw();

    //change colors "when pressed"
}

function mode__gameOVER()
{
    c.beginPath();
    c.font      = "100px serif";
    c.fillStyle = "#000000";
    c.fillText("GAME OVER", 100, 100);
    c.fill();
}