---
title: Warm-Up no.01, Introduction to Python, Programming, Comments
titleSHORT: Warm-Up no.01
semester: Fall 2025
class: Interactive and Experience Design
classCode: DES3090
type: warm-ups
visible: yes
---
![image of a Circuit Playground Express in an enclosure](/img/DES3090/enclosure__02.jpg)
## Internal Check-in
So first, check-in with yourself and see how you’re feeling. Are you nervous? Excited? Does doing anything that looks like algebra make you stressed out? Does the word “math” stress you out? Take a moment to see what’s happening and take note of how it changes. Whatever the case, the feeling is valid. Just take a sec to take a breath.

## What are we doing here?
All we’re doing is typing words. That’s it.

If you’re getting frustrated, stressed, or see somebody else get something you do not, try to recenter yourself that you’re just typing words. You may just have to retype them (“refactor”), interrogate why they are not working (“debug”), or just make sure you’re updating the correct file.

Most of the words we’ll be typing are a programming language called [Python](https://en.wikipedia.org/wiki/Python_(programming_language)). Specifically it is a version of Python called [“CircuitPython” (check here for more about the CircuitPython project and devices that utilize it)](https://circuitpython.org/) which is designed with devices like the CPX in mind. The differences between Python and CircuitPython will probably not come up for us, but if we experience any, we’ll tackle them together.

## A note for astute nerds
Note that you can program the CPX in different ways. One is with Circuit Python like we’re doing. Another is something called MakeCode that uses visual blocks and javascript, another is with Arduino which uses C++. You may see examples with these different options; if you want to talk about how to translate them or if they are doing something that you cannot do with CircuitPython happy to do that.

## My reasons for selecting Python
(if you care, nbd if you don’t)
If you’ve taken New Directions in Virtual Space or Programming for Visual Artists in New Media you have experienced programming in C# or Javascript (note this is not the same as Java, for reasons that are quite dumb) respectively. Unity is a popular program and Javascript is totally a viable language worth learning but I like Python for several reasons that you may or may not be curious about.
- *Python is good for beginning programmers.* It doesn’t use semicolons to indicate the end of lines (which many people forget and then get frustrated about) and it forces you to indent your code in a way that will make it much easier to read. It also doesn’t use something called “datayping” which many people find confusing when they initially learn programming.
- *Python is relevant in design*. If you end up doing coding in Glyphs or Robofont, they both use Python. A good next step for making type-based animations is a program called Drawbot, which uses Python. 
- *Even if you don’t end up using Python, you’ll be set up for learning another language effectively*. If you learn something more hardcore like C or C++, Javascript, expressions in AfterEffects (this  or PHP, all of those are basically “kinda like Python but with a couple of different rules” so you’ll be in a good place to learn those.

## Comments (and why they are important)
Code (Python, assembly, C, whatever) is for machines. A programming language may be made to be easier to read or contain elements that sound like human speech, but they are not in fact human speech. In order to facilitate this process for human beings, there are something called comments. You can use them to describe what your entire code is doing, what a given group of lines is doing or to visually separate elements. Below is the basic red blinky LED example you uploaded to your CPX last week to make sure it works with comments added.

```python
"""
This is a multiline comment, you use it to 
describe what the program does, or a more 
involved piece of code. 
You just type 3 quotation marks to start a 
multiline comment "block" and then another 3
quotation mark to end the block. 
This code turns the red blinky LED (labeled D13)
on then waits, then turns it off, then waits.
That's it.
(Code is originally by Lady Ada, but is super 
perfunctory)
"""

# this is a single line comment
# you start it with a octothorpe/hashmark and have to put 
# one at the beginning of each line.
# typically you don't use it with a long block of text.
# use them to describe what the next couple of lines do
# or use them to visually separate code. 

# import statements 
# ----------------------------
import time
from adafruit_circuitplayground import cp
# ----------------------------

# main loop
# ----------------------------
while True:
    # turn LED on
    cp.red_led = True
    
    # wait a bit
    time.sleep(0.5)
    
    # turn LED off
    cp.red_led = False
    
    # wait a bit
    time.sleep(0.5)
# ----------------------------
```
## Where to look things up
Some of the things we’ll be coding are specific to the CPX. For example the code the parts that read “cp.button_a” as you can imagine, were made to specifically work with the CPX. If you’re looking for how to do things in Python, look on websites like w3schools. 

[This is the documentation for the “API” (Application Programming Interface) or code specific to the Circuit Python Express.](https://circuitpython.readthedocs.io/projects/circuitplayground/en/latest/)

While that reference is exhaustive, I would recommend looking through [these examples](https://github.com/adafruit/Adafruit_CircuitPython_CircuitPlayground/tree/main/examples) and then looking for the relevant example (the files should be carefully labelled for playing back soundfiles, playing tones, using the IR sensors, accelerometer, etc.)

Be sure to also look at examples and tutorials on [the learning side of adafruit’s website](https://learn.adafruit.com/adafruit-circuit-playground-express). There are also fun guides for projects people have made. Please be mindful that there are other types of Circuit Playgrounds with slightly different specs, as well as other ways to program the Circuit Playground (arduino, makeCode, etc.) keep that in mind when viewing the examples of other folks. That is not any indication you shouldn’t try these methods out and feel free to ask about anything else you’d like to know more about. 
