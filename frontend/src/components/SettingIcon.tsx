import {SettingId} from "../dialogs";

// 24×24 stroke paths, by the setting each stands for
const paths: Record<SettingId, string> = {
    [SettingId.Theme]: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 3v18M12 8l6.5 6.5M12 14l4 4',
    [SettingId.Animations]: 'M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9zM19 17v4M17 19h4',
    [SettingId.FollowRedirects]: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0-6 6v5',
    [SettingId.ReuseConnections]: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
    [SettingId.Retries]: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
    [SettingId.Cookies]: 'M12 3a9 9 0 1 0 9 9a4 4 0 0 1-4-4a4 4 0 0 1-5-5M8.5 9h.01M8 14.5h.01M12.5 12.5h.01M14.5 17h.01',
    [SettingId.Timeout]: 'M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 9v4l2.5 2M9 2h6',
    [SettingId.VerifyTls]: 'M12 3l7 3v5c0 4.5-3 8.3-7 10c-4-1.7-7-5.5-7-10V6zM9 12l2 2l4-4',
};

export function SettingIcon(props: {id: SettingId}) {
    return (
        <span class="flex size-7 flex-none items-center justify-center rounded-md bg-accent/20 text-accent">
            <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d={paths[props.id]}/>
            </svg>
        </span>
    );
}
