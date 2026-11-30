function ears()
{
    //keys and listeners
    //-------------------------------------------------------
    window.addEventListener("resize", resize_canvas);
    window.addEventListener("keydown", check__DOWN);
    window.addEventListener("keyup", check__UP)
}

function resize_canvas()
{
    canvas.width      = window.innerWidth;
    canvas.height     = window.innerHeight;

    start.x           = canvas.width/2 - start.w/2;
    start.y           = canvas.height/2 - start.h/2;
    restart.x         = canvas.width/2 - restart.w/2;
    restart.y         = canvas.height/2 - restart.h/2;
    
    story_to_player.x = canvas.width - story_to_player.w - 50;
    story_to_player.y = canvas.height - story_to_player.h;
    
    ground_plane.w    = canvas.width;
    ground_plane.y    = canvas.height - ground_plane.h;
}

function check__mouseDOWN(e)
{
    idle_frames = 0;

    if(attract_mode && (gameMODE == MODE.title || gameMODE == MODE.story))
    {
        enter__PLAYERselect();
    }
}

function check__mouseMOVE(e)
{
    mouse_x = e.clientX;
    mouse_y = e.clientY;
    idle_frames = 0;
    update__MENUcursor();
}

function current__MENUbutton()
{
    if(gameMODE == MODE.title)
    {
        return start;
    }

    if(gameMODE == MODE.game_over)
    {
        return restart;
    }

    if(gameMODE == MODE.story && story__SHOWarrow())
    {
        return story_to_player;
    }

    return null;
}

function update__MENUcursor()
{
    const active_button = current__MENUbutton();

    if(active_button && active_button.check__PRESSED(mouse_x, mouse_y))
    {
        canvas.style.cursor = "pointer";
    }else if(gameMODE == MODE.player_select && get__PLAYERselectChoiceAt(mouse_x, mouse_y))
    {
        canvas.style.cursor = "pointer";
    }else
    {
        canvas.style.cursor = "default";
    }
}

function check__CLICK(e)
{
    idle_frames = 0;

    if(attract_mode && (gameMODE == MODE.title || gameMODE == MODE.story))
    {
        enter__PLAYERselect();
        return;
    }

    if(gameMODE == MODE.player_select)
    {
        const selected = get__PLAYERselectChoiceAt(e.clientX, e.clientY);
        if(selected)
        {
            player_select_choice = selected;
            choose__PLAYER(player_select_choice);
            return;
        }
    }

    const active_button = current__MENUbutton();
    if(active_button)
    {
        if(active_button.check__PRESSED(e.clientX, e.clientY))
        {
            active_button.buttonFUNC();
        }
    }
}

function check__UP(e)
{
    if(e.key == 'u' || e.key == 'U')
    {
        window.location.href = 'index.html';
        return;
    }

    if(DEBUGGING){ console.log(`key is UP --> ${e.key}`); }   
    idle_frames = 0;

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

    if(e.key == 'f' || e.key == 'F')
    {
        player_2.BUTTONjump = false;
    }
}

function check__DOWN(e) 
{
    if(e.key == 'u' || e.key == 'U')
    {
        window.location.href = 'index.html';
        return;
    }

    if(DEBUGGING){console.log(`key is down --> ${e.key}`);}
    idle_frames = 0;

    if(attract_mode && (gameMODE == MODE.title || gameMODE == MODE.story))
    {
        enter__PLAYERselect();
        return;
    }

    if(gameMODE == MODE.title)
    {
        if(e.key == 'Enter' || e.key == 'f' || e.key == 'F')
        {
            start.buttonFUNC();
            return;
        }
    }

    if(gameMODE == MODE.game_over)
    {
        if(e.key == 'Enter' || e.key == 'f' || e.key == 'F')
        {
            restart.buttonFUNC();
            return;
        }
    }

    if(gameMODE == MODE.story)
    {
        if(e.key == 'Enter' || e.key == 'f' || e.key == 'F')
        {
            advance__STORY();
            return;
        }
    }

    if(gameMODE == MODE.player_select)
    {
        if(e.key == 'ArrowLeft' || e.key == '1' || e.key == 'a')
        {
            player_select_choice = "kai";
            return;
        }

        if(e.key == 'ArrowRight' || e.key == '2' || e.key == 'd')
        {
            player_select_choice = "shmo";
            return;
        }

        if(e.key == 'Enter' || e.key == 'f' || e.key == 'F')
        {
            choose__PLAYER(player_select_choice);
            return;
        }
    }
    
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

    if(e.key == 'f' || e.key == 'F')
    {
        if(!player_2.BUTTONjump)
        {
            player_2.BUTTONjump = true;
        }
    }
}
//-------------------------------------------------------
