function ears()
{
    //keys and listeners
    //-------------------------------------------------------
    window.addEventListener("resize", resize_canvas);
    window.addEventListener("keydown", check__DOWN);
    window.addEventListener("keyup", check__UP)
    window.addEventListener("click", check__CLICK);
    window.addEventListener("mousedown", check__mouseDOWN);
    window.addEventListener("mousemove", check__mouseMOVE);
}

function resize_canvas()
{
    canvas.width      = window.innerWidth;
    canvas.height     = window.innerHeight;

    start.x           = canvas.width/2 - start.w/2;
    start.y           = canvas.height/2 - start.h/2;
    
    story_to_player.x = canvas.width - story_to_player.w - 50;
    story_to_player.y = canvas.height - story_to_player.h;
    
    ground_plane.w    = canvas.width;
    ground_plane.y    = canvas.height - ground_plane.h;
}

function check__mouseDOWN(e)
{
    if(gameMODE == MODE.story)
    {
        //change colors when pressed
        if (story_to_player.check__PRESSED(e.clientX, e.clientY))
        {
            let rando_fill = Math.floor(Math.random() * 16777215);
            story_to_player.fill = `#${rando_fill.toString(16)}`;
        }

    }
}

function check__mouseMOVE(e)
{
    mouse_x = e.clientX;
    mouse_y = e.clientY;
}

function check__CLICK(e)
{
    if(gameMODE == MODE.title)
    {
        if(start.check__PRESSED(e.clientX, e.clientY))
        {
            start.buttonFUNC();
        }
    }

    if(gameMODE == MODE.story)
    {
        if(story_to_player.check__PRESSED(e.clientX, e.clientY))
        {
            story_to_player.buttonFUNC();
        }
    }
}

function check__UP(e)
{
    if(DEBUGGING){ console.log(`key is UP --> ${e.key}`); }   

    let code = e.keyCode;

    if(e.key == 'a')
    {
        if(player_2.BUTTONleft)
        {
            player_2.BUTTONleft = false;
        }
    }

    if(e.key == 'd')
    {
        if(player_2.BUTTONright)
        {
            player_2.BUTTONright = false;
        }
    }

    if(e.key == 'ArrowRight')
    {
        if(player_1.BUTTONright)
        {
            player_1.BUTTONright = false;
        }        
    }

    if(e.key == 'ArrowLeft')
    {
        if(player_1.BUTTONleft)
        {
            player_1.BUTTONleft = false;
        }        
    }
    
    if(e.key == ' ')
    {
        if(player_1.BUTTONjump)
        {
            player_1.BUTTONjump = false;
        }
    }

    if(code == 83)
    {
        player_2.BUTTONjump = false;
    }
}

function check__DOWN(e) 
{
    if(DEBUGGING){console.log(`key is down --> ${e.key}`);}
    
    if(e.key == 'd')
    {
        if(!player_2.BUTTONright)
        {
            player_2.BUTTONright = true;
        }
    }

    if(e.key == 'a')
    {
        if(!player_2.BUTTONleft)
        {
            player_2.BUTTONleft = true;
        }       
    }

    if(e.key == 'ArrowLeft')
    {
        if(!player_1.BUTTONleft)
        {
            player_1.BUTTONleft = true;
        }           
    }
    
    if(e.key == 'ArrowRight')
    {
        if(!player_1.BUTTONright)
        {
            player_1.BUTTONright = true;
        }    
    }

    if(e.key == ' ')
    {
        if(!player_1.BUTTONjump)
        {
            player_1.BUTTONjump = true;
        }
    }

    if(e.key == 's')
    {
        if(!player_2.BUTTONjump)
        {
            player_2.BUTTONjump = true;
        }
    }
}
//-------------------------------------------------------
