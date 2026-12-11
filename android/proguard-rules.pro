# Keep JavascriptInterface methods so they can be called from the web view
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep the Bridge class specifically
-keep class com.spotshowdown.app.MainActivity$Bridge { *; }

# Keep AdMob classes used via reflection in MainActivity
-keep class com.google.android.gms.ads.MobileAds { *; }
-keep class com.google.android.gms.ads.AdView { *; }
-keep class com.google.android.gms.ads.AdSize { *; }
-keep class com.google.android.gms.ads.AdRequest { *; }
-keep class com.google.android.gms.ads.AdRequest$Builder { *; }

# Keep the UMP consent API used via reflection
-keep class com.google.android.ump.** { *; }

