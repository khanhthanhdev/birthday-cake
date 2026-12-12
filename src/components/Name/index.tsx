import type { ChangeEvent, Dispatch, KeyboardEventHandler, Ref, SetStateAction } from "react";

interface NameProps {
  ref: Ref<HTMLInputElement>;
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  shareMode: boolean;
  playing: boolean;
  run: boolean;
  onKeyDown: KeyboardEventHandler<HTMLInputElement>;
}

export const Name = ({
  ref,
  name,
  setName,
  shareMode,
  playing,
  run,
  onKeyDown,
}: NameProps) => {
  const onChange = (e: ChangeEvent<HTMLInputElement>) => setName(e.target.value);

  // Once the party starts the name is a title, not a field.
  const locked = shareMode || playing;

  return (
    <div className="name-bar">
      <input
        id="name"
        ref={ref}
        className={locked ? "name-input locked" : "name-input"}
        hidden={locked && !name}
        value={name}
        onChange={onChange}
        onKeyDown={onKeyDown}
        disabled={locked || run}
        readOnly={locked || run}
        spellCheck={false}
        autoFocus
        placeholder="Who is the cake for?"
        aria-label="Name of the birthday person"
      />
    </div>
  );
};
