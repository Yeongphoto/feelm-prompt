!macro customInit
  IfFileExists "$INSTDIR\resources\invide-installed" 0 +2
  Abort
!macroend

!macro customInstall
  FileOpen $0 "$INSTDIR\resources\feelm-beta-installed" w
  FileWrite $0 "nsis"
  FileClose $0
!macroend
