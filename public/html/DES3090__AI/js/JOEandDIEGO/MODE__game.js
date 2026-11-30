function check__COLLISIONS()
{
    // check collisions 
    for(let j = 0; j < objects.length; j++)
    {
        //(LETTERS to PLAYERS)
        if(objects[j] instanceof player)
        {

            for(let i = 0; i < letters.length; i++)
            {
                let p = objects[j];
                let l = letters[i];
                let b = 50 //buffer

                //check player moving left
                if( p.x       < l.x + l.w   &&
                    p.x       > l.x         &&
                    p.y       > l.y         &&
                    p.y       < l.y + l.h
                )
                {
                    p.SAFE__L = false;
                }

                //check player moving right
                if( p.x + p.w > l.x         &&
                    p.x + p.w < l.x + l.w   &&
                    p.y       > l.y         &&
                    p.y       < l.y + l.h
                )
                {
                    p.SAFE__R = false;
                }

                //check player moving up                
                if( p.x + p.w > l.x         &&
                    p.x       < l.x + l.w   &&
                    p.y       < l.y + l.h   &&
                    p.y       > l.y 
                )
                {
                    p.SAFE__U = false;

                    if(p.status == player.JUMPING)
                    {
                        p.y = l.y + l.h;
                    }
                }

                //check player moving down
                if( p.x + p.w > l.x         &&
                    p.x       < l.x + l.w   &&
                    p.y + p.h > l.y         &&
                    p.y + p.h < l.y + l.h
                )
                {
                    p.SAFE__D = false;
                }

                // if bottom of a letter is
                // penetrating top of player
                // and laterally overlapping,
                // as long as the letter is falling
                // you are CRUSHED
                if( l.status == letterFALLING.FALLING &&
                    l.y + l.h > p.y && 
                    l.y < p.y &&
                    p.x + p.w - b > l.x &&   
                    p.x + b < l.x + l.w &&
                    (p.y + p.h >= ground_plane.y ||
                    !p.SAFE__D)
                )
                {   
                    letters[i].status = letterFALLING.STILL;
                    if(!objects[j].status != player.CRUSHED)
                    {
                        objects[j].status = player.CRUSHED;

                        if(!DEBUGGING)
                        {                            
                            if(j == 0)
                            {
                                winner = 1;
                            }else
                            {
                                winner = 2;
                            }
                            gameMODE = MODE.game_over;
                        }
                    }                   
                }
            }
        }                
    }

    for(let i = 0; i < letters.length; i++)
    {
        //if there is a letter below this one, stop falling
        for(let j = 0; j < letters.length; j++)
        {
            if(letters[i].y + letters[i].h >=  letters[j].y &&
                letters[i].y < letters[j].y  &&
                letters[i].x + letters[i].w >= letters[j].x &&
                letters[i].x < letters[j].x +  letters[j].w &&
                i != j 
            )
            {
                if(letters[i].status == letterFALLING.FALLING)
                {
                    letters[i].status = letterFALLING.STILL;                
                }
            }
        }  
    }   
}

function update__POSITIONS()
{
    //letters only fall
    for(let i = 0; i < letters.length; i++)
    {
        
        if(letters[i].y + letters[i].h < ground_plane.y && 
            (letters[i].status == letterFALLING.FALLING || 
                letters[i].status == letterFALLING.BABY))
        {
            
            letters[i].y += letter_fall_speed;

            if(letters[i].y + letters[i].h > 0)
            {
                if(letters[i].status == letterFALLING.BABY)
                {
                    letters[i].status = letterFALLING.FALLING;
                }
            }
        }else if(letters[i].y + letters[i].h >= ground_plane.y)
        {

            letters[i].y       = ground_plane.y - letters[i].h;
            letters[i].status  = letterFALLING.DYING;
        }
    }

    //manage PLAYERS
    for(let i = 0; i < objects.length; i++)
    {
        if(objects[i] instanceof player)
        {
            //fall if above ground (and not JUMPING)
            if(
                objects[i].y + objects[i].h < ground_plane.y && 
                (objects[i].status == player.IDLE ||
                objects[i].status == player.FALLING || 
                objects[i].status == player.MOVING) &&
                objects[i].SAFE__D
            )
            {
                objects[i].y += speed;
            }else
            {
                if(objects[i].status == player.FALLING)
                {
                    objects[i].status = player.IDLE;
                }
            }
            
            //PLAYER moving (left and right)
            // >>------------------------------------------------------>
            if(objects[i].BUTTONleft)
            {                
                if(objects[i].status == player.IDLE)
                {
                    objects[i].status    = player.MOVING;
                    objects[i].direction = player.LEFT;
                }
                
                if(objects[i].status == player.MOVING &&
                    objects[i].direction == player.LEFT &&
                    objects[i].x > 0
                )
                {
                    if(objects[i].SAFE__L)
                    {
                        objects[i].x -= speed;
                    }                    
                }

                if((objects[i].status == player.JUMPING || objects[i].status == player.FALLING) &&
                    objects[i].x > 0 &&
                    objects[i].SAFE__L
                )
                {
                    objects[i].x -= speed * .7;
                }
            }

            if(objects[i].BUTTONright)
            {
                if(objects[i].status == player.IDLE)
                {
                    objects[i].status    = player.MOVING;
                    objects[i].direction = player.RIGHT;
                }

                if(objects[i].status == player.MOVING && 
                objects[i].direction == player.RIGHT && 
                objects[i].x + objects[i].w <= canvas.width &&
                objects[i].SAFE__R)
                {
                    objects[i].x += speed;
                }

                if((objects[i].status == player.JUMPING || objects[i].status == player.FALLING) && 
            objects[i].x + objects[i].w <= canvas.width &&
            objects[i].SAFE__R)
                {
                    objects[i].x += speed * .7;
                }
            }

            if(!objects[i].BUTTONleft && !objects[i].BUTTONright)
            {
                if(objects[i].status == player.MOVING)
                {
                    objects[i].status = player.IDLE;
                }
            }
            
            

            //PLAYER jumping 
            // >>------------------------------------------------------>

            if(objects[i].BUTTONjump)
            {           
                //STARTING JUMP     
                if(objects[i].status != player.JUMPING &&
                    objects[i].status != player.FALLING
                )
                {
                    objects[i].status = player.JUMPING;
                    objects[i].jumpSPEED = objects[i].base_jumpSPEED;
                    objects[i].jump__start__y = objects[i].y;
                }

                if(objects[i].status == player.JUMPING &&
                    objects[i].jumpSPEED > 1.0 &&
                    objects[i].SAFE__U)
                {  
                    objects[i].y -= objects[i].jumpSPEED;
                    objects[i].jumpSPEED = Math.abs((objects[i].jump__start__y - objects[i].jump_height)  - objects[i].y)/6;

                }else if(objects[i].status == player.JUMPING && 
                    objects[i].jumpSPEED <= 1.0 )
                {
                    objects[i].jumpSPEED = 0;
                    objects[i].status = player.FALLING; 
                }
            }

            if(!objects[i].BUTTONjump)
            {
 
                if(objects[i].status == player.JUMPING)
                {
                    objects[i].status = player.FALLING; 
                }
            }
            // >>------------------------------------------------------>
        }
    }
    
    screen_scroll -= 3;
    
}

function draw__GAMEobjects()
{
    //draw bg and background clouds
    //(doing 2 of each that are connected to loop)
    c.drawImage(bg, 0, 0, canvas.width, canvas.height);

    c.save();
    c.globalAlpha = 0.2;
    c.drawImage(clouds__0, Math.floor(screen_scroll * 0.2) % canvas.width, 0, canvas.width, canvas.height);
    c.drawImage(clouds__0, canvas.width + (Math.floor(screen_scroll * 0.2) % canvas.width), 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    c.globalAlpha = 0.4;
    c.drawImage(clouds__1, (Math.floor(screen_scroll * 0.4)  % canvas.width), 0, canvas.width, canvas.height);
    c.drawImage(clouds__1, canvas.width + (Math.floor(screen_scroll * 0.4)  % canvas.width), 0, canvas.width, canvas.height);
    c.restore();

    //draw all "objects"
    for(let i = 0; i < objects.length; i++)
    {
        if(i == 0 || i == 1)
        {
            objects[i].draw_sprite();
        }
    }

    //draw all the letters
    for(let i = 0; i < letters.length; i++)
    {
        if(letters[i].life > 0)
        {
            if(letters[i].life < letters[i].lifeMAX)
            {
                c.save();
                c.globalAlpha = letters[i].life/letters[i].lifeMAX;
            }
                letters[i].draw();

            if(letters[i].life < letters[i].lifeMAX)
            {
                c.restore();
            }

        }
    }


    //draw foreground clouds

    c.save();
    c.globalAlpha = 0.3;
    c.drawImage(clouds__2,(Math.floor(screen_scroll * 0.6)  % canvas.width), 0, canvas.width, canvas.height);
    c.drawImage(clouds__2, canvas.width + (Math.floor(screen_scroll * 0.6)  % canvas.width), 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    c.globalAlpha = 0.5;
    c.drawImage(clouds__3,(Math.floor(screen_scroll * 0.8)  % canvas.width), 0, canvas.width, canvas.height);
    c.drawImage(clouds__3, canvas.width + (Math.floor(screen_scroll * 0.8)  % canvas.width), 0, canvas.width, canvas.height);
    c.restore();

    c.save();
    c.globalAlpha = 0.8;
    c.drawImage(clouds__4, (Math.floor(screen_scroll * 1.0)  % canvas.width), 0, canvas.width, canvas.height);
    c.drawImage(clouds__4, canvas.width + (Math.floor(screen_scroll * 1.0)  % canvas.width), 0, canvas.width, canvas.height);
    c.restore();
}

function manage__ARRAYS()
{          
    // make letters
    if(lettersFALLING)
    {
        if(interval < interval__max)
        {
            interval++;
        }else if(interval >= interval__max)
        {
            total_letters++;
            if(total_letters % letter_speed_interval == 0)
            {
                letter_fall_speed *= 1.1;
            }
            interval = 0;

            if(letters.length < max_letters)
            {
                //add new letter
                rx =  Math.floor(Math.random()*canvas.width);
                rn = Math.floor(Math.random()*26);
                rl = alphabet[rn];
                letters.push(new letterFALLING(rx, -200, rl, rn, letter_w[rn]*.5, letter_h[rn]*.5));
            }
        }
   
    }
    
    //gradually fade letters 
    i = letters.length;
    while(i--)
    {
        if(letters[i].status == letterFALLING.STILL)
        {
            letters[i].status = letterFALLING.FALLING
        }

        if(letters[i].status == letterFALLING.DYING && letters[i].life >= 0)
        {
            letters[i].life -= 1;
        }else if(letters[i].status == letterFALLING.DYING && letters[i].life < 0)
        {
            letters.splice(i, 1);
        }            
    }

    //reset safety flags for movement
    for(let i = 0; i < objects.length; i++)
    {
        if(objects[i] instanceof player)
        {
            if(!objects[i].SAFE__L)
            {
                objects[i].SAFE__L = true;
            }

            if(!objects[i].SAFE__R)
            {
                objects[i].SAFE__R = true;
            }

            if(!objects[i].SAFE__U)
            {
                objects[i].SAFE__U = true;
            }

            if(!objects[i].SAFE__D)
            {
                objects[i].SAFE__D = true;
            }
        }
    }
}
