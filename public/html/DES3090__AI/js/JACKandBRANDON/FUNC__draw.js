function draw__CHIPS()
{
        //player 1 chips
        for(let i = 0; i < player_1__bet; i++)
        {
            if(i == 0)
            {
                c.drawImage(chip_bot, chipLOC__p01__x, chipLOC__p01__y, 2550*.07, 3300*.07);
            }else
            {
                c.drawImage(chip, chipLOC__p01__x, chipLOC__p01__y - (i*chip__h), 2550*.07, 3300*.07);
            }
            
        }
    
        //player 2 chips
        for(let i = 0; i < player_2__bet; i++)
        {
            if(i == 0)
            {
                c.drawImage(chip_bot, chipLOC__p02__x, chipLOC__p02__y, 2550*.07, 3300*.07);
            }else
            {
                c.drawImage(chip, chipLOC__p02__x, chipLOC__p02__y - (i*chip__h), 2550*.07, 3300*.07);
            }            
        }
        
}

// main draw 
//------------------------------------------------------------------------------>
function draw()
{
    //CLEAR/REFRESH THE SCREEN
    c.fillStyle = "#FFFFFF";
    c.fillRect(0, 0, canvas.width, canvas.height);

    if(gameMODE == MODE.title)
    {
        //apple drink, it's greeeeeeeeen.
        c.fillStyle = "#18882d";
        c.fillRect(0, 0, canvas.width, canvas.height);

        //calculate scale 
        const scale_factor = canvas.height/1080;
        const bg_w = 1920*scale_factor;
        const bg_h = 1080*scale_factor;

        //center dat (horizontally);
        const bg_x = canvas.width/2 - bg_w/2;

        //draw title
        c.drawImage(title_screen_bg, bg_x, 0, bg_w, bg_h);    
        
        //draw cursor
        c.drawImage(cursor, 
        cursorLOC__title[title__cOPTION][title__cITEM][0]*scale_factor, 
        cursorLOC__title[title__cOPTION][title__cITEM][1]*scale_factor, 85, 99);
    }
    else if(gameMODE == MODE.game)
    {
        //draw game board (bottom)

        c.drawImage(bg__texture, diag__x, diag__y, 1920, 1080);
        c.drawImage(bg__texture, diag__x+1920,diag__y, 1920, 1080);
        c.drawImage(bg__texture, diag__x,diag__y+1080, 1920, 1080);
        c.drawImage(bg__texture, diag__x+1920,diag__y+1080, 1920, 1080);

        const scale_factor = canvas.height/1080;
        const bg_w = 1920*scale_factor;
        const bg_h = 1080*scale_factor;
        const bg_x = canvas.width/2 - bg_w/2;
        
        c.drawImage(bg, 0, 0, 1920, 1080);
        
        /*
        c.save();
            
            c.translate(300, 550+600);

            c.rotate(diag__x * (Math.PI/180));
            c.drawImage(HAND__L__rest, 0, -400, 600, 600);

        c.restore();
        c.drawImage(HAND__R__rest, 900, 550, 600, 600);
        */
        if(diag__x >= -1920)
        {
            diag__x--;
        }else 
        {
            diag__x = 0;
        }

        if(diag__y >= -1080)
        {
            diag__y--;
        }else
        {
            diag__y = 0;
        }


        if(gameSTATE == STATE.p1__betting)
        {
            //player indicator

            //c.drawImage(cursor, cursorLOC__p01__x, cursorLOC__p01__y, 2550*.04, 3300*.04);               
            draw__CHIPS();  
        }else if(gameSTATE == STATE.p2__betting)
        {
            //player indicator
            c.drawImage(cursor, cursorLOC__p02__x, cursorLOC__p02__y, 2550*.04, 3300*.04);
            draw__CHIPS();
        }else if(gameSTATE == STATE.initial_HANDS)
        {
            console.log("got here");
            //initial hands
            if(p1__hand.length == 0)
            {
                p1__hand.push(deck[0]);
                p1__hand__value += deck[0].value;

                p1__hand.push(deck[1]);
                p1__hand__value += deck[1].value;
                deck.splice(0,2);

                console.log(p1__hand__value);
            }

            if(p2__hand.length == 0)
            {
                p2__hand.push(deck[0]);
                p2__hand__value += deck[0].value;

                p2__hand.push(deck[1]);
                p2__hand__value += deck[0].value;

                deck.splice(0,2);
            }

            //advance game state
            gameSTATE = STATE.p1__playing;
            draw__CHIPS();
            draw__HANDS();

        }else if(gameSTATE == STATE.p1__playing)
        {
            c.drawImage(cursor, cursorLOC__p01__x, cursorLOC__p01__y, 85, 99);               
            c.drawImage(cursor, cursor__LOC__curr__x, cursor__LOC__curr__y, 85, 99);   
            
            if(p1__hand.length > 2)
            {
                if(dd__int__curr < dd__int__max)
                {
                    dd__int__curr++;
                }else
                {
                    dd__int__curr = 0;
                    dd__white = !dd__white;
                }

                if(dd__white)
                {
                    c.drawImage(doubleDOWN__white, -60 , 410, 2550*.2, 3300*.2);            
                }else
                {
                    c.drawImage(doubleDOWN__red, -60 , 410, 2550*.2, 3300*.2);            
                }
            }

            c.drawImage(hitandstand, -80, 200, 2550*.2, 3300*.2);
            draw__CHIPS();
            draw__HANDS();

        }else if (gameSTATE == STATE.p2__playing)
        {   
            c.drawImage(cursor, cursorLOC__p02__x, cursorLOC__p02__y, 2550*.04, 3300*.04);
            c.drawImage(cursor, cursor__LOC__curr__x, cursor__LOC__curr__y, 2550*.03, 3300*.03);               
            c.drawImage(hitandstand, -80, 200, 2550*.2, 3300*.2);

            if(p2__hand.length > 2)
            {
                if(dd__int__curr < dd__int__max)
                {
                    dd__int__curr++;
                }else
                {
                    dd__int__curr = 0;
                    dd__white = !dd__white;
                }

                if(dd__white)
                {
                    c.drawImage(doubleDOWN__white, -60 , 410, 2550*.2, 3300*.2);            
                }else
                {
                    c.drawImage(doubleDOWN__red, -60 , 410, 2550*.2, 3300*.2);            
                }
            }

            draw__CHIPS();
            draw__HANDS();
        }else if(gameSTATE == STATE.checkWINNER)
        {
            console.log(`player 1 hand --> ${p1__hand__value}, player 2 hand --> ${p2__hand__value}`);
            if(p1__hand__value > p2__hand__value)
            {
                c.drawImage(cursor, cursorLOC__p01__x, cursorLOC__p01__y, 2550*.04, 3300*.04);
            }else if(p2__hand__value > p1__hand__value)
            {
                c.drawImage(cursor, cursorLOC__p02__x, cursorLOC__p02__y, 2550*.04, 3300*.04);
            }else
            {
                c.drawImage(cursor, cursorLOC__p01__x, cursorLOC__p01__y, 2550*.04, 3300*.04);
                c.drawImage(cursor, cursorLOC__p02__x, cursorLOC__p02__y, 2550*.04, 3300*.04);

                console.log("HANDS EQUAL, PUSH!! ! ");
            }

            draw__CHIPS();
            draw__HANDS();

            // reset values
            /*

            */
        }
    }

    //RECURRR R R daaa a a a t
    requestAnimationFrame(draw);        
}