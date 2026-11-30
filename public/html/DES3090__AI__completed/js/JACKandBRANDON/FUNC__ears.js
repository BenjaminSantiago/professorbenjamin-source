//ears (add listeners to events)
//-------------------------------------------------------
function EARS()
{
    window.addEventListener("resize",   resize_canvas);   
    window.addEventListener("click",    EAR__click);
    window.addEventListener("keyup",    EAR__keyUP);
    window.addEventListener("keydown",  EAR__keyDOWN);
    window.addEventListener('focus',    EAR__focus); 
}
    
async function EAR__focus()
{
    if(!ac)
    {
        ac = new (window.AudioContext || window.webkitAudioContext)(); 
        await load_audioFILE('bg_music', 'audio/JACKandBRANDON/PERILSOUNDTRACK.optimized.mp3');
    }

    //play_AUDIO('bg_music');
}

function resize_canvas()
{
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
}

function EAR__click(e)
{
    console.log(`{x:${e.clientX}, y:${e.clientY}}`);
}

function EAR__keyDOWN(e)
{
    //track keys if we need for debugging
    //console.log(`${e.key}`)

}

function EAR__keyUP(e)
{
    const is_p1_up = e.key == 'ArrowUp';
    const is_p1_down = e.key == 'ArrowDown';
    const is_p1_action = e.key == 'Enter';
    const is_p2_up = e.key == 'w' || e.key == 'W';
    const is_p2_down = e.key == 's' || e.key == 'S';
    const is_p2_action = e.key == 'f' || e.key == 'F';
    const title_up = is_p1_up || is_p2_up;
    const title_down = is_p1_down || is_p2_down;
    const title_action = is_p1_action || is_p2_action;

    if(e.key == 'u' || e.key == 'U')
    {
        window.location.href = 'index.html';
        return;
    }

    if(e.key == 'y' || e.key == 'Y')
    {
        if(gameMODE == MODE.game)
        {
            rules__showing = !rules__showing;
        }
        return;
    }

    if(gameMODE == MODE.game && rules__showing)
    {
        return;
    }

    if(gameMODE == MODE.game && match__finalACTIVE)
    {
        play_AUDIO('menu_confirm');
        return__TOTITLE();
        return;
    }

    // UP
    //--------------------------------------------
    if(title_up)
    {
        if(gameMODE == MODE.title)
        {
            play_AUDIO('menu_tick');
            if(title__cITEM > 0)
            {
                title__cITEM--;
            }else
            {
                title__cITEM = cursorLOC__title[title__cOPTION].length-1;
            }   
        }else if(is_p1_up && gameSTATE == STATE.p1__betting && player_1__bet < player_1__stack)
        {
            play_AUDIO('bet_adjust');
            player_1__bet = Math.min(player_1__bet + CREDIT__step, player_1__stack);
        }else if(is_p1_up && gameSTATE == STATE.p1__playing)
        {
            play_AUDIO('menu_tick');
            if(cursor__LOC__curr__y == cursorLOC__menu02__y)
            {
                cursor__LOC__curr__y = cursorLOC__menu01__y;
            }else if(cursor__LOC__curr__y == cursorLOC__menu03__y && can__PLAYERDOUBLEDOWN(1))
            {
                cursor__LOC__curr__y = cursorLOC__menu02__y;
            }
        }else if(is_p2_up && gameSTATE == STATE.p2__betting && !game__vsCPU && player_2__bet < player_2__stack)
        {
            play_AUDIO('bet_adjust');
            player_2__bet = Math.min(player_2__bet + CREDIT__step, player_2__stack);
        }else if(is_p2_up && gameSTATE == STATE.p2__playing && !game__vsCPU)
        {
            play_AUDIO('menu_tick');
            if(cursor__LOC__curr__y == cursorLOC__menu02__y)
            {
                cursor__LOC__curr__y = cursorLOC__menu01__y;
            }else if(cursor__LOC__curr__y == cursorLOC__menu03__y && can__PLAYERDOUBLEDOWN(2))
            {
                cursor__LOC__curr__y = cursorLOC__menu02__y;
            }
        }
    }

    // DOWN
    //--------------------------------------------
    if(title_down)
    {
        if(gameMODE == MODE.title)
        {
            play_AUDIO('menu_tick');
            if(title__cITEM < cursorLOC__title[title__cOPTION].length-1)
            {
                title__cITEM++;
            }else
            {
                title__cITEM = 0;
            }   
        }
        else if(is_p1_down && gameSTATE == STATE.p1__betting)
        {
            if(player_1__bet > 0)
            {
                play_AUDIO('bet_adjust');
                player_1__bet = Math.max(player_1__bet - CREDIT__step, 0);
            }
            
        }else if(is_p1_down && gameSTATE == STATE.p1__playing)
        {
            play_AUDIO('menu_tick');
            if(cursor__LOC__curr__y == cursorLOC__menu01__y)
            {
                cursor__LOC__curr__y = cursorLOC__menu02__y;
            }else if(cursor__LOC__curr__y == cursorLOC__menu02__y && can__PLAYERDOUBLEDOWN(1))
            {
                cursor__LOC__curr__y = cursorLOC__menu03__y;
            }
        }else if(is_p2_down && gameSTATE == STATE.p2__betting && !game__vsCPU)
        {
            if(player_2__bet > 0)
            {
                play_AUDIO('bet_adjust');
                player_2__bet = Math.max(player_2__bet - CREDIT__step, 0);
            }
            
        }else if(is_p2_down && gameSTATE == STATE.p2__playing && !game__vsCPU)
        {
            play_AUDIO('menu_tick');
            if(cursor__LOC__curr__y == cursorLOC__menu01__y)
            {
                cursor__LOC__curr__y = cursorLOC__menu02__y;
            }else if(cursor__LOC__curr__y == cursorLOC__menu02__y && can__PLAYERDOUBLEDOWN(2))
            {
                cursor__LOC__curr__y = cursorLOC__menu03__y;
            }
            
        }
    }

    // ENTER
    //--------------------------------------------
    if(title_action || (is_p1_action && gameMODE == MODE.game) || (is_p2_action && gameMODE == MODE.game))
    {
        if(deal__singleCARD || round__cleanupACTIVE)
        {
            return;
        }

        const speech_key = get__speechBUBBLE_KEY();
        if(gameMODE == MODE.game && speech_key)
        {
            play_AUDIO('menu_confirm');
            if(speech_key == 'suddendeath')
            {
                start__SUDDENDEATHROUND();
                return;
            }
            start__ROUNDCLEANUP();
            return;
        }

        if(gameMODE == MODE.title)
        {
            play_AUDIO('menu_tick');       
            if(title__cOPTION == 2)
            {
                setup__MATCHFROMTITLE();
                gameMODE = MODE.game;
            }else 
            {
                if(title__cOPTION == 0){ title__modeITEM = title__cITEM; }
                if(title__cOPTION == 1){ title__goalITEM = title__cITEM; }
                title__cOPTION++;
                title__cITEM = 0;

            }
        }
        else if(is_p1_action && gameSTATE == STATE.p1__betting)
        {
            play_AUDIO('menu_confirm');
            gameSTATE = STATE.p2__betting;
        }else if(is_p2_action && gameSTATE == STATE.p2__betting)
        {
            if(!game__vsCPU)
            {
                play_AUDIO('menu_confirm');
                play_AUDIO('new_round');
                reset__PLAYCURSOR();
                gameSTATE = STATE.initial_HANDS;
            }
        }else if(is_p1_action && gameSTATE == STATE.p1__playing)
        {
            //HIT
            if(cursor__LOC__curr__y == cursorLOC__menu01__y &&
            can__PLAYERHIT(1))
            {
                do__PLAYERHIT(1);
            }else if(cursor__LOC__curr__y == cursorLOC__menu01__y)
            {
                play_AUDIO('cant_select');
            }

            //DOUBLE DOWN
            if (cursor__LOC__curr__y == cursorLOC__menu03__y && can__PLAYERDOUBLEDOWN(1))
            {
                do__PLAYERDOUBLEDOWN(1);
            }else if(cursor__LOC__curr__y == cursorLOC__menu03__y)
            {
                play_AUDIO('cant_select');
            }

            //STAND
            if(cursor__LOC__curr__y == cursorLOC__menu02__y)
            {
                do__PLAYERSTAND(1);
            }
        }else if(is_p2_action && gameSTATE == STATE.p2__playing)
        {
            if(game__vsCPU){ return; }

            if(cursor__LOC__curr__y == cursorLOC__menu02__y)
            {
                do__PLAYERSTAND(2);
            }
        
            if(cursor__LOC__curr__y == cursorLOC__menu01__y &&
            can__PLAYERHIT(2))
            {
                do__PLAYERHIT(2);
            }else if(cursor__LOC__curr__y == cursorLOC__menu01__y)
            {
                play_AUDIO('cant_select');
            }

            if (cursor__LOC__curr__y == cursorLOC__menu03__y && can__PLAYERDOUBLEDOWN(2))
            {
                do__PLAYERDOUBLEDOWN(2);
            }else if(cursor__LOC__curr__y == cursorLOC__menu03__y)
            {
                play_AUDIO('cant_select');
            }
        }
    }

}
