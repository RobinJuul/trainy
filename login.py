"""Log in to Garmin Connect once and keep the login on this Mac.

The password goes to Garmin only and is never saved. What is saved is the
login Garmin gives back, in ~/.garminconnect, readable only by you.
"""
import getpass, os, sys
from garminconnect import (Garmin, GarminConnectAuthenticationError, GarminConnectConnectionError,
                           GarminConnectTooManyRequestsError)

TOKENS = os.path.expanduser(os.getenv("GARMINTOKENS") or "~/.garminconnect")


def saved_login():
    try:
        Garmin().login(TOKENS)
        return True
    except GarminConnectAuthenticationError:
        return False


def main():
    if saved_login():
        print("Already logged in to Garmin.")
        return
    print("\nLog in with your Garmin Connect account. Your password is not saved,\nand nothing shows on screen while you type it.\n")
    for left in (2, 1, 0):
        email, password = input("Email: ").strip(), getpass.getpass("Password: ")
        try:
            Garmin(email, password, prompt_mfa=lambda: input("Code Garmin sent you: ").strip()).login(TOKENS)
            break
        except GarminConnectAuthenticationError:
            print("Garmin did not accept that." + (" Try again.\n" if left else ""))
    else:
        sys.exit("Check your email and password at connect.garmin.com, then run ./install again.")
    if not saved_login():
        sys.exit("The login worked but could not be saved in " + TOKENS)
    print("Logged in.")


if __name__ == "__main__":
    try:
        main()
    except GarminConnectTooManyRequestsError:
        sys.exit("Garmin is blocking new logins for now. Wait an hour, then run ./install again.")
    except GarminConnectConnectionError:
        sys.exit("Could not reach Garmin. Check your internet connection, then run ./install again.")
    except (KeyboardInterrupt, EOFError):
        sys.exit("\nStopped. Run ./install again when you are ready.")
