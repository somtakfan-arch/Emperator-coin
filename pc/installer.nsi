; Установщик «Хапуги» для Windows. Ставит без прав администратора в папку пользователя. Собирает build.mjs: makensis -DAPP=... -DOUT=... -DVER=... -DLIST=...
Unicode true
!ifdef FAST ; для проверки: ставится то же самое, но собирается быстро
SetCompressor zlib
!else
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!endif
Name "Хапуга"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Hapuga"
RequestExecutionLevel user
!include MUI2.nsh
!ifdef NSIS_WIN32_MAKENSIS ; собираем и на Windows, и на Linux
!define SL "\"
!else
!define SL "/"
!endif
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Hapuga.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Запустить «Хапугу»"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"
VIProductVersion "${VER}.0"
VIAddVersionKey /LANG=${LANG_RUSSIAN} "ProductName" "Хапуга"
VIAddVersionKey /LANG=${LANG_RUSSIAN} "FileDescription" "Установка игры «Хапуга»"
VIAddVersionKey /LANG=${LANG_RUSSIAN} "FileVersion" "${VER}"
VIAddVersionKey /LANG=${LANG_RUSSIAN} "LegalCopyright" ""
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\Hapuga"

Section
  ; старая версия могла быть запущена: просим закрыть, иначе файлы не заменятся
  retry:
  ClearErrors
  IfFileExists "$INSTDIR\Hapuga.exe" 0 fresh
  FileOpen $0 "$INSTDIR\Hapuga.exe" a
  IfErrors 0 closed
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "«Хапуга» сейчас запущена. Закрой игру и нажми «Повтор»." IDRETRY retry
  Abort
  closed:
  FileClose $0
  RMDir /r "$INSTDIR\resources\app"
  fresh:
  SetOutPath "$INSTDIR"
  File /r "${APP}${SL}*"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  CreateShortCut "$DESKTOP\Хапуга.lnk" "$INSTDIR\Hapuga.exe"
  CreateShortCut "$SMPROGRAMS\Хапуга.lnk" "$INSTDIR\Hapuga.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "Хапуга"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Hapuga.exe"
  WriteRegStr HKCU "${UN}" "Publisher" "Emperator"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  ; удаляем только то, что ставили. Сохранения в AppData\Roaming\Hapuga остаются
  Delete "$DESKTOP\Хапуга.lnk"
  Delete "$SMPROGRAMS\Хапуга.lnk"
  !include "${LIST}" ; каждый файл по имени: чужое в этой папке не трогаем
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UN}"
SectionEnd
