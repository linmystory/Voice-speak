package com.getcapacitor;
import android.os.Bundle;
import androidx.appcompat.app.AppCompatActivity;
public class BridgeActivity extends AppCompatActivity {
    @Override protected void onCreate(Bundle savedInstanceState) { super.onCreate(savedInstanceState); }
    public Bridge getBridge() { return null; }
    public void registerPlugin(Class<? extends Plugin> plugin) {}
}
