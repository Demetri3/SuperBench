using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Management;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.Serialization.Json;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("SuperBench")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyProduct("SuperBench")]
[assembly: AssemblyCopyright("Copyright 2026 @Demetri3")]

internal sealed class SuperBench : Form
{
    private const string DocumentUrl = "https://app.superbench.invalid/index.html";
    private const string Community = "https://superbench-community.shinygrain16.chatgpt.site/#";
    private readonly WebView2 web = new WebView2();
    private bool scanning;
    private bool ready;

    [DllImport("user32.dll")]
    private static extern bool SetProcessDpiAwarenessContext(IntPtr context);

    [STAThread]
    private static void Main()
    {
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new SuperBench());
    }

    private SuperBench()
    {
        Text = "SuperBench";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(5,9,16);
        var area = Screen.PrimaryScreen.WorkingArea;
        Size = new Size(Math.Min(1160,area.Width), Math.Min(860,area.Height));
        MinimumSize = new Size(400,500);
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        web.AllowExternalDrop = false;
        Controls.Add(web);
        Shown += Initialize;
        Resize += delegate {
            if (ready && WindowState == FormWindowState.Minimized)
                web.CoreWebView2.PostWebMessageAsJson("{\"type\":\"pause\"}");
        };
    }

    private async void Initialize(object sender, EventArgs args)
    {
        try {
            var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                      "SuperBench","WebView");
            var environment = await CoreWebView2Environment.CreateAsync(null, folder);
            await web.EnsureCoreWebView2Async(environment);
            var core = web.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.PermissionRequested += (s,a) => a.State = CoreWebView2PermissionState.Deny;
            core.NewWindowRequested += (s,a) => a.Handled = true;
            core.NavigationStarting += (s,a) => {
                if (a.Uri != DocumentUrl) a.Cancel = true;
            };
            core.NavigationCompleted += (s,a) => { if (a.IsSuccess) ready = true; };
            core.WebMessageReceived += OnMessage;
            core.AddWebResourceRequestedFilter("https://*/*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (s,a) => {
                if (a.Request.Uri == DocumentUrl) {
                    var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("App.html");
                    a.Response=environment.CreateWebResourceResponse(stream,200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
                } else a.Response=environment.CreateWebResourceResponse(null,403,"Blocked","");
            };
            core.Navigate(DocumentUrl);
            web.Focus();
        } catch (Exception) {
            MessageBox.Show("Could not start SuperBench. Extract the whole ZIP to a writable folder and check that Microsoft Edge WebView2 Runtime is installed.",Text);
            Close();
        }
    }

    private async void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (!ready || args.Source != DocumentUrl) return;
        try {
            string command = args.TryGetWebMessageAsString();
            if (command == "scan") {
                if (scanning) return;
                scanning = true;
                try {
                    string json = await Task.Run((Func<string>)Scan);
                    if (!IsDisposed && !web.IsDisposed)
                        web.CoreWebView2.PostWebMessageAsJson("{\"type\":\"scan\",\"values\":"+json+"}");
                } finally { scanning = false; }
                return;
            }
            if (command.Length > 1900) return;
            if (command == "account" || command == "rankings" ||
                    Regex.IsMatch(command, @"\Areview=[A-Za-z0-9%_.!~*'()-]+\z"))
                Process.Start(new ProcessStartInfo(Community + command) { UseShellExecute = true });
        } catch (Exception) {
            if (!IsDisposed && !web.IsDisposed)
                web.CoreWebView2.PostWebMessageAsJson("{\"type\":\"error\",\"message\":\"Check your default browser or enter device details manually.\"}");
        }
    }

    // Use only allowlisted WMI columns. Do not query serials, user or machine names.
    private static void Query(string sql, Action<ManagementBaseObject> read)
    {
        try {
            using (var search = new ManagementObjectSearcher(sql)) {
                search.Options.Timeout = TimeSpan.FromSeconds(2);
                using (var rows = search.Get()) {
                    foreach (ManagementBaseObject row in rows) using (row) { read(row); }
                }
            }
        } catch (ManagementException) { }
          catch (COMException) { }
          catch (UnauthorizedAccessException) { }
    }

    private static string Scan()
    {
        var info = new Dictionary<string,string>();
        Query("SELECT Manufacturer,Model,TotalPhysicalMemory,NumberOfLogicalProcessors FROM Win32_ComputerSystem", row => {
            info["model"] = (row["Manufacturer"]+" "+row["Model"]).Trim();
            if (row["TotalPhysicalMemory"] != null)
                info["ram"] = (Convert.ToDouble(row["TotalPhysicalMemory"])/1073741824.0).ToString("F2",CultureInfo.InvariantCulture)+" GiB usable";
            info["threads"] = Convert.ToString(row["NumberOfLogicalProcessors"]);
        });
        Query("SELECT Caption,BuildNumber FROM Win32_OperatingSystem", row =>
            info["os"] = (row["Caption"]+"").Replace("Microsoft ","")+" (build "+row["BuildNumber"]+")");
        Query("SELECT Name FROM Win32_Processor", row => info["cpu"] = Convert.ToString(row["Name"]));
        var gpus = new List<string>();
        var drivers = new List<string>();
        Query("SELECT Name,DriverVersion,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate FROM Win32_VideoController", row => {
            if (row["Name"] != null) gpus.Add(row["Name"].ToString());
            if (row["DriverVersion"] != null) drivers.Add(row["DriverVersion"].ToString());
            if (row["CurrentHorizontalResolution"] != null && row["CurrentVerticalResolution"] != null && !info.ContainsKey("display")) {
                info["display"] = row["CurrentHorizontalResolution"]+" × "+row["CurrentVerticalResolution"]+" px";
                if (Convert.ToInt32(row["CurrentRefreshRate"])>1) info["refresh"] = row["CurrentRefreshRate"]+" Hz";
            }
        });
        info["gpu"] = String.Join(" / ",gpus);
        info["driver"] = String.Join(" / ",drivers);
        using (var bytes = new MemoryStream()) {
            var serializer = new DataContractJsonSerializer(typeof(Dictionary<string,string>),
                new DataContractJsonSerializerSettings { UseSimpleDictionaryFormat = true });
            serializer.WriteObject(bytes, info);
            return Encoding.UTF8.GetString(bytes.ToArray());
        }
    }
}
