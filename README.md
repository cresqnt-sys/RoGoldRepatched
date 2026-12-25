<div align="center">

# RoGoldRepatched

This patches the [RoGold extension](https://chromewebstore.google.com/detail/rogold-roblox-your-way/mafcicncghogpdpaieifglifaagndbni) allowing you to get the Developer Edition ($10/month or $300/lifetime) for free. Some features won't work though, refer to [features that won't work](#features-that-wont-work).

</div>

---

## Usage

**Assuming you're not a developer, go to releases and download the latest executable.**

If you are a developer, figure it out yourself... I'm sure you're smart enough :3

## Screenshots

> [!NOTE]
> Heads up! Streamer mode was enabled for the screenshots below which is why all the UIs are redacted...

<table>
  <tr>
    <td width="50%"><img src="https://i.postimg.cc/gj1TNk5r/image.png" width="100%" /></td>
    <td width="50%"><img src="https://i.postimg.cc/90DkdqLG/image.png" width="100%" /></td>
  </tr>
  <tr>
    <td width="50%" valign="middle"><img src="https://i.postimg.cc/K8SWTjBw/image.png" width="100%" /></td>
    <td width="50%" valign="middle"><img src="https://i.postimg.cc/fT0Fkmty/image.png" width="100%" /></td>
  </tr>
</table>

## Options (For Developers)

```sh
node src/cli.js --detect     # list detected browsers and RoGold folders
node src/cli.js --yes        # patch the top detected folder without asking
node src/cli.js --dry-run    # show what would change, write nothing
node src/cli.js --restore    # put the original files back
node src/cli.js --help
node src/cli.js --version
```

## Features that won't work

Basically some features are enforced by a server and can't just be patched on your PC, below is a list (courtesy of an orange spiked (spark?) ball):

- Playtime weekly recaps, period recaps, and the server session explorer
- My Roblox passport link sharing, badge stats, cloud sync, and notes
- Friends page "Played Together" filter
- Avatar cloud drafts, private outfits, catalog wishlist, and publishing community outfits
- Profile badge pinning, game badge completion tracking, and paid Trading or Developer widgets on the Portfolio Board
- Writing game reviews
- Posting trade ads
- Developer calendar planning and plan sync
- Paid reward tracks and grants (Advent Calendar, Daily Rewards, Leveling Ultimate track, and Shop grants)
- Event Tracker and Event Tracker alerts (gated by a server-signed staff flag, not Developer tier)

### A few features only work locally:

- **My Roblox / Playtime dashboard:** client UI and local tracking work, but server-filtered Developer/Studio rows will not appear.
- **Themes:** preset and local themes apply on your screen, but creating, uploading, or publishing themes and showing paid themes to other users fail on the server.
- **Disconnect history:** viewing, searching, and exporting local history work, but cloud archive sync is rejected by the server.

## Contributing

Contributions are welcome! I'm too lazy to write guidelines or whatever, but just open a PR and if I have time I'll review it.

## License

MIT NON-AI License. See [LICENSE](LICENSE).

---

<sub>This project is not affiliated with or endorsed by RoGold or Alrovi ApS.</sub>
