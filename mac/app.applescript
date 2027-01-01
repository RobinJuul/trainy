-- Updates the data, then opens the dashboard. ./install puts the folder's location in folder.txt.
on run
	set here to read (path to resource "folder.txt") as «class utf8»
	set progress total steps to -1
	set progress description to "Getting your latest data from Garmin…"
	if (do shell script "test -x " & quoted form of (here & "/jarvis") & " && echo yes || echo no") is "no" then
		activate
		display alert "The dashboard folder has moved" message "It used to be at " & here & ". Run install again from its new place." giving up after 60
		return
	end if
	set logFile to do shell script "mktemp -t training-dashboard"
	set pid to do shell script quoted form of (here & "/jarvis") & " > " & quoted form of logFile & " 2>&1 & echo $!"
	repeat while (do shell script "kill -0 " & pid & " 2>/dev/null && echo yes || echo no") is "yes"
		delay 0.3
	end repeat
	set said to do shell script "cat " & quoted form of logFile & "; rm -f " & quoted form of logFile
	if said contains "login has expired" then
		activate
		display alert "Your Garmin login has expired" message "Open Terminal and run this to log in again:" & return & return & quoted form of (here & "/install") giving up after 120
	else if said contains "Could not update" then
		activate
		display alert "Could not get new data from Garmin" message "The dashboard shows your last saved data. Check your internet connection and try again." giving up after 30
	end if
end run
