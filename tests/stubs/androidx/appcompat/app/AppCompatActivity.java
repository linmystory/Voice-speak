package androidx.appcompat.app;
public class AppCompatActivity extends android.app.Activity {
    private final androidx.activity.OnBackPressedDispatcher dispatcher = new androidx.activity.OnBackPressedDispatcher();
    public androidx.activity.OnBackPressedDispatcher getOnBackPressedDispatcher() { return dispatcher; }
}
