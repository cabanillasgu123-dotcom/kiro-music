package com.kiromusic.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KiroLibraryPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
